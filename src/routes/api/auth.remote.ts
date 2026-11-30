import { command, form, getRequestEvent } from "$app/server";
import * as v from "valibot";
import { db } from "../../prisma/db";
import { createSession, deleteAllUserSessions, deleteSession, deleteSessionCookie, getLocals, getSessionUser, setSessionCookie } from "#lib/server/sessions.ts";
import { error, invalid, redirect } from "@sveltejs/kit";
import { encryptedSchema, nonEmptyString, sessionTokenSchema } from "#lib/schemas.ts";
import { generateAccountNumber } from "#lib/server/random.ts";

export const login = command(
	v.object({
		accountNumber: nonEmptyString(),
		authKey: nonEmptyString(),
	}),
	async ({ accountNumber, authKey }) => {
		const user = await db.orm.public.User
			.select('id', 'authKeyHash')
			.where({ accountNumber })
			.first()
		if (!user) error(401, 'Invalid credentials');

		const isValid = await Bun.password.verify(authKey, user.authKeyHash)
		if (!isValid) error(401, 'Invalid credentials')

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


export const deleteUser = form(
	async () => {
		const { locals } = getRequestEvent();

		const ownedRooms = await db.orm.public.Room.first({ ownerId: locals.userId })
		if (ownedRooms) error(400, 'User with owned rooms cannot be deleted')

		await db.orm.public.User.where({ id: locals.userId }).delete()
		await deleteAllUserSessions(locals.userId)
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
	const { locals } = getRequestEvent()

	if (locals.sessionToken) {
		await deleteSession(locals.sessionToken);
		deleteSessionCookie()
		redirect(303, '/auth')
	}
});

export const deleteOtherSession = form(
	v.object({
		id: sessionTokenSchema()
	}),
	async ({ id }) => {
		const { locals } = getRequestEvent()
		const sessionToken = id

		const userId = await getSessionUser(sessionToken)
		if (!userId || userId !== locals.userId) invalid('Session does not exist')

		await deleteSession(sessionToken)
	})

export const deleteAllSessions = form(
	async () => {
		const { locals } = getRequestEvent()
		await deleteAllUserSessions(locals.userId)
		deleteSessionCookie()
		redirect(303, '/auth')
	}
)
