
import { getLocals } from "#lib/server/sessions.ts";
import { query } from "$app/server";
import { db } from "../../prisma/db";

// TODO move this to some /api/ route
// Includes every room's topics, for unread markers and search
export const getMemberships = query(async () => {
	const { userId } = getLocals()

	const rooms = await db.orm.public.Membership
		.where({ userId })
		.orderBy(m => m.createdAt.desc())
		.select('id', 'nameEncrypted', 'roomKeyEncrypted')
		.include('room', r => r
			.select('id', 'nameEncrypted')
			.include('topics', t => t.select('id', 'nameEncrypted', 'lastMessageAt').orderBy(t => t.createdAt.asc())))
		.all()

	return rooms
})
