import { form, getRequestEvent } from "$app/server";
import * as v from "valibot";
import { db } from "../../prisma/db";
import { createSession, deleteAllUserSessions, deleteSession, deleteSessionCookie, getSessionUser, setSessionCookie } from "#lib/server/sessions.ts";
import { error, invalid, redirect } from "@sveltejs/kit";
import { nonEmptyString, sessionTokenSchema } from "#lib/schemas.ts";

export const auth = form(
	v.object({
		username: nonEmptyString(),
		password: nonEmptyString(),
		action: v.picklist(['login', 'register'])
	}),
	async ({ username, password, action }) => {
		if (action === 'login') {
			const user = await db.orm.public.User.first({ username });
			if (!user) invalid('Invalid credentials');

			const isCorrect = await Bun.password.verify(password, user.passwordHash)
			if (!isCorrect) invalid('Invalid credentials')

			const token = await createSession(user.id);
			setSessionCookie(token)
			redirect(303, "/");
		} else {
			const passwordHash = await Bun.password.hash(password)
			try {
				const newUser = await db.orm.public.User.create({ username, passwordHash });
				const token = await createSession(newUser.id);
				setSessionCookie(token)
				redirect(303, "/");
			} catch (error) {
				if (error instanceof Error && 'sqlState' in error && error.sqlState === '23505') {
					invalid('Username is taken');
				}
				throw error;
			}
		}
	},
);


export const deleteUser = form(
	async () => {
		const { locals } = getRequestEvent();

		const ownedItems = await db.orm.public.Item.first({ creatorId: locals.userId })
		if (ownedItems) error(400, 'User with owned items cannot be deleted')

		await db.orm.public.User.where({ id: locals.userId }).delete()
		await deleteAllUserSessions(locals.userId)
	}
)

export const deleteThisSession = form(async () => {
	const { locals } = getRequestEvent()

	if (locals.sessionToken) {
		await deleteSession(locals.sessionToken);
		deleteSessionCookie()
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
	}
)
