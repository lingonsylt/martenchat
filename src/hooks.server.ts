import "temporal-polyfill/global";
import type { Handle } from "@sveltejs/kit/hooks";
import { deleteSessionCookie, getSessionUser, getSessionCookie } from "#lib/server/sessions.ts";
import { redirect } from "@sveltejs/kit";

export const handle: Handle = async ({ event, resolve }) => {
	const sessionToken = getSessionCookie()

	if (sessionToken) {
		const userId = await getSessionUser(sessionToken);
		if (!userId) {
			deleteSessionCookie()
		} else {
			event.locals.userId = userId;
			event.locals.sessionToken = sessionToken;
		}
	}
	if (event.locals.userId && event.url.pathname === '/auth') redirect(303, '/');
	if (!event.locals.userId && event.route.id?.startsWith('/(main)')) redirect(303, '/auth')

	const response = await resolve(event);
	return response;
}
