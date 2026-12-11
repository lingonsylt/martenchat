import { command, form } from "$app/server";
import * as v from "valibot";
import { db } from "../../prisma/db";
import { createSession, deleteAllUserSessions, deleteSession, deleteSessionByHash, deleteSessionCookie, getLocals, getSessionUserByHash, setSessionCookie } from "#lib/server/sessions.ts";
import { error, redirect } from "@sveltejs/kit";
import { destroyAvatarsIfUnreferenced, destroyLater } from "#lib/server/cdn.ts";
import { encryptedSchema, nonEmptyString, sessionTokenSchema } from "#lib/schemas.ts";
import { generateAccountNumber } from "#lib/server/random.ts";
import { publish } from "#lib/server/events.ts";

export const login = command(
	v.object({
		accountNumber: nonEmptyString(),
		authKey: nonEmptyString(),
	}),
	async ({ accountNumber, authKey }) => {
		const user = await db.orm.public.User
			.select('id', 'authKeyHash', 'bannedAt')
			.where({ accountNumber })
			.first()
		if (!user) error(401, 'Invalid credentials');

		const isValid = await Bun.password.verify(authKey, user.authKeyHash)
		if (!isValid) error(401, 'Invalid credentials')
		if (user.bannedAt) error(403, 'This account has been banned for breaking the rules of too many rooms')

		const token = await createSession(user.id);
		setSessionCookie(token)
		return { ok: true };
	},
);

export const register = command(
	v.object({
		nameEncrypted: encryptedSchema('name'),
		authKey: nonEmptyString(),
	}),
	async ({ nameEncrypted, authKey }) => {
		const authKeyHash = await Bun.password.hash(authKey)

		for (let attempt = 0; attempt < 10; attempt++) {
			const accountNumber = generateAccountNumber();
			try {
				const newUser = await db.orm.public.User.create({ accountNumber, nameEncrypted, authKeyHash });

				const token = await createSession(newUser.id);
				setSessionCookie(token)

				return { ok: true, accountNumber }
			} catch (error) {
				if (error instanceof Error && 'sqlState' in error && error.sqlState === '23505') {
					continue
				}
				throw error;
			}
		}

		return { ok: false, error: 'Failed to generate unique account number' };
	},
);


// Requires the auth key (derived from the passphrase) as confirmation
export const deleteUser = command(
	nonEmptyString(),
	async (authKey) => {
		const { userId } = getLocals()

		const user = await db.orm.public.User.select('authKeyHash', 'avatarFileId').where({ id: userId }).first()
		if (!user) error(404, 'User not found')
		if (!(await Bun.password.verify(authKey, user.authKeyHash))) error(401, 'Wrong passphrase')

		const ownedRoom = await db.orm.public.Room.first({ ownerId: userId })
		if (ownedRoom) error(400, 'You own rooms. Transfer their ownership or delete them first')

		const memberships = await db.orm.public.Membership.select('avatarFileId', 'roomId').where({ userId }).all()
		const joinRequests = await db.orm.public.JoinRequest.select('avatarFileId').where({ userId }).all()

		await db.orm.public.User.where({ id: userId }).delete()
		// Reports reference their target by user id only (see Report in the schema)
		await db.orm.public.Report.where({ targetUserId: userId }).delete()
		await deleteAllUserSessions(userId)
		deleteSessionCookie()
		publish(...memberships.map(({ roomId }) => ({ type: 'room' as const, roomId })))

		destroyLater(() => destroyAvatarsIfUnreferenced([user.avatarFileId, ...[...memberships, ...joinRequests].map(m => m.avatarFileId)]))
	}
)

export const validateAuthKey = command(
	nonEmptyString(),
	async (authKey) => {
		const { userId } = getLocals()

		const user = await db.orm.public.User.select('authKeyHash').where({ id: userId }).first()
		if (!user) error(404, 'User not found')

		const isValid = await Bun.password.verify(authKey, user.authKeyHash)
		return isValid
	}
)

export const deleteThisSession = form(async () => {
	const { sessionToken } = getLocals()

	await deleteSession(sessionToken);
	deleteSessionCookie()
	redirect(303, '/auth')
});

// Takes the SHA-256 hex hash of the session token, as listed by getAllUserSessions
export const deleteOtherSession = command(
	sessionTokenSchema(),
	async (id) => {
		const { userId } = getLocals()
		const tokenHash = id

		const sessionUserId = await getSessionUserByHash(tokenHash)
		if (!sessionUserId || sessionUserId !== userId) error(404, 'Session does not exist')

		await deleteSessionByHash(tokenHash)
	})

export const deleteAllSessions = command(
	async () => {
		const { userId } = getLocals()
		await deleteAllUserSessions(userId)
		deleteSessionCookie()
	}
)
