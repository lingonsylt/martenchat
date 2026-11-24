import { uuidSchema } from "#lib/schemas.ts";
import { getLocals } from "#lib/server/sessions.ts";
import { query } from "$app/server";
import { error } from "@sveltejs/kit";
import { db } from "../../prisma/db";


export const getMemberships = query(async () => {
	const { userId } = getLocals()

	const rooms = await db.orm.public.Membership
		.where({ userId })
		.orderBy(m => m.createdAt.desc())
		.select('nameEncrypted', 'roomKeyEncrypted')
		.include('room', r => r.select('id', 'nameEncrypted'))
		.all()

	return rooms
})

export const getRoomData = query(uuidSchema(), async (roomId) => {
	const { userId } = getLocals()

	const membership = await db.orm.public.Membership.first({ roomId, userId })
	if (!membership) error(404, 'Room not found')

	const room = await db.orm.public.Room
		.where({ id: roomId })
		.include('topics', t => t.select('id', 'nameEncrypted'))
		.include('memberships', m => m.select('id', 'nameEncrypted'))
		.first()

	if (!room) error(404, 'Room not found')
	return room
})
