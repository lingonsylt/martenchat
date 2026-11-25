import { encryptedSchema, uuidSchema } from '#lib/schemas.ts'
import { getLocals } from '#lib/server/sessions.ts'
import { command, form, query } from '$app/server'
import * as v from 'valibot'
import { db } from '../../prisma/db'
import { error } from '@sveltejs/kit'

export const createRoom = command(
	v.object({
		roomNameEncrypted: encryptedSchema('name'),
		ownerNameEncrypted: encryptedSchema('name'),
		roomKeyForOwner: encryptedSchema('symmetricKey'),
	}),
	async ({ roomNameEncrypted, ownerNameEncrypted, roomKeyForOwner }) => {
		const { userId } = getLocals()

		const room = await db.orm.public.Room.create({
			nameEncrypted: roomNameEncrypted,
			ownerId: userId
		})

		await db.orm.public.Membership.create({
			roomId: room.id,
			userId,
			nameEncrypted: ownerNameEncrypted,
			roomKeyEncrypted: roomKeyForOwner
		})
	}
)

export const deleteRoom = form(
	v.object({
		id: uuidSchema()
	}),
	async ({ id }) => {
		const { userId } = getLocals()

		const room = await db.orm.public.Room.first({ id })
		if (!room || room.ownerId !== userId) error(400, 'Room is not owned or existent')

		await db.orm.public.Room.where({ id }).delete()
	}
)

export const getRoom = query(uuidSchema(), async (roomId) => {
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
