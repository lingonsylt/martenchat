import { getLocals } from "#lib/server/sessions.ts";
import { query } from "$app/server";
import { error } from "@sveltejs/kit";
import { db } from "../../prisma/db";

export const getAccountData = query(async () => {
	const { userId } = getLocals()
	const user = await db.orm.public.User.select('accountNumber', 'nameEncrypted').where({ id: userId }).first()
	if (!user) error(404, 'User not found')
	return user
})
