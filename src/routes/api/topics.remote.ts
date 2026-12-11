import { encryptedSchema, uuidSchema } from '#lib/schemas.ts'
import { getLocals } from '#lib/server/sessions.ts'
import { command, form } from '$app/server'
import * as v from 'valibot'
import { db } from '../../prisma/db'
import { error } from '@sveltejs/kit'

export const createTopic = command(
	v.object({
		nameEncrypted: encryptedSchema('name'),
		roomId: uuidSchema(),
	}),
	async ({ nameEncrypted, roomId }) => {
		const { userId } = getLocals()

		const room = await db.orm.public.Room.first({ id: roomId })
		if (!room || room.ownerId !== userId) error(400, 'Room is not owned or existent')

		await db.orm.public.Topic.create({ nameEncrypted, roomId })
	}
)

export const deleteTopic = form(
	v.object({
		id: uuidSchema()
	}),
	async ({ id }) => {
		const { userId } = getLocals()

		const topic = await db.orm.public.Topic.select('roomId').where({ id }).first()
		if (!topic) error(400, 'Topic is not owned or existent')

		const room = await db.orm.public.Room.first({ id: topic.roomId })
		if (!room || room.ownerId !== userId) error(400, 'Topic is not owned or existent')

		await db.orm.public.Topic.where({ id }).delete()
	}
)
