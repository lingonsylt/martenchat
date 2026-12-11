import { getRequestEvent } from '$app/server';
import { randomBytes } from "crypto";
import { redis, SHA256 } from "bun";
import { error } from "@sveltejs/kit";

const SESSION_LIFETIME_SEC = 60 * 60 * 24;

interface SessionMeta {
	createdAt: number
	userAgent: string
}

const generateSessionToken = () => randomBytes(32).toString('hex')

const hashSessionToken = (sessionToken: string) => SHA256.hash(sessionToken, 'hex')

// Returns the authenticated user's locals. Throws 401 if there is no valid session,
// since remote function requests are not covered by the route guard in hooks.server.ts
export const getLocals = () => {
	const { locals } = getRequestEvent()
	if (!locals.userId || !locals.sessionToken) error(401, 'Unauthorized')
	return { userId: locals.userId, sessionToken: locals.sessionToken }
}

export const getSessionCookie = () => {
	const { cookies } = getRequestEvent();
	return cookies.get("sessionToken")
}

export const setSessionCookie = (sessionToken: string) => {
	const { cookies } = getRequestEvent();

	cookies.set('sessionToken', sessionToken, {
		path: '/',
		expires: new Date(Date.now() + SESSION_LIFETIME_SEC * 1000),
		httpOnly: true
	});
}

export const deleteSessionCookie = () => {
	const { cookies } = getRequestEvent();
	cookies.delete('sessionToken', {});
}

export const createSession = async (userId: string) => {
	const sessionToken = generateSessionToken()

	const tokenHash = hashSessionToken(sessionToken)

	const { request } = getRequestEvent()
	const meta: SessionMeta = {
		createdAt: Date.now(),
		userAgent: request.headers.get('user-agent')?.slice(0, 200) ?? 'Unknown'
	}

	await redis.setex(`session:${tokenHash}`, SESSION_LIFETIME_SEC, userId);
	await redis.setex(`session_meta:${tokenHash}`, SESSION_LIFETIME_SEC, JSON.stringify(meta));
	await redis.sadd(`user_sessions:${userId}`, tokenHash);

	return sessionToken;
};

export const getSessionUser = async (sessionToken: string) => redis.get(`session:${hashSessionToken(sessionToken)}`);

export const getAllUserSessions = async (userId: string) => redis.smembers(`user_sessions:${userId}`);

export const hashOf = (sessionToken: string) => hashSessionToken(sessionToken)

// Lists the user's live sessions, pruning expired ones from the user's session set
export const listUserSessions = async (userId: string) => {
	const tokenHashes = await getAllUserSessions(userId)
	const sessions: ({ id: string } & SessionMeta)[] = []

	for (const tokenHash of tokenHashes) {
		const sessionUserId = await redis.get(`session:${tokenHash}`)
		if (sessionUserId !== userId) {
			await redis.srem(`user_sessions:${userId}`, tokenHash)
			continue
		}
		const rawMeta = await redis.get(`session_meta:${tokenHash}`)
		let meta: SessionMeta = { createdAt: 0, userAgent: 'Unknown' }
		try {
			if (rawMeta) meta = JSON.parse(rawMeta)
		} catch {
			// keep defaults
		}
		sessions.push({ id: tokenHash, ...meta })
	}

	return sessions.sort((a, b) => b.createdAt - a.createdAt)
}

export const getSessionUserByHash = async (tokenHash: string) => redis.get(`session:${tokenHash}`);

export const deleteSession = async (sessionToken: string) => deleteSessionByHash(hashSessionToken(sessionToken))

// Other sessions are only known by their token hash (see getAllUserSessions)
export const deleteSessionByHash = async (tokenHash: string) => {
	const userId = await redis.get(`session:${tokenHash}`);

	if (userId) {
		await redis.srem(`user_sessions:${userId}`, tokenHash);
	}
	await redis.del(`session:${tokenHash}`, `session_meta:${tokenHash}`);
};

export const deleteAllUserSessions = async (userId: string) => {

	const tokenHashes = await redis.smembers(`user_sessions:${userId}`);

	if (tokenHashes.length > 0) {
		const sessionKeys = tokenHashes.flatMap((hash: string) => [`session:${hash}`, `session_meta:${hash}`]);
		await redis.del(...sessionKeys);
	}

	await redis.del(`user_sessions:${userId}`);
};
