import { getLocals } from '#lib/server/sessions.ts';
import { query } from '$app/server';
import { db } from '../../prisma/db';

// TODO move this to some /api/ route
export const getMemberships = query(async () => {
	const { userId } = getLocals();

	const rooms = await db.orm.public.Membership.where({ userId })
		.orderBy((m) => m.createdAt.desc())
		.select('id', 'nameEncrypted', 'roomKeyEncrypted')
		.include('room', (r) => r.select('id', 'nameEncrypted'))
		.all();

	return rooms;
});
