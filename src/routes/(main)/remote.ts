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
