import { encryptedSchema, uuidSchema } from '#lib/schemas.ts'
import { getLocals } from '#lib/server/sessions.ts'
import { command } from '$app/server'
import { destroyFile, destroyLater } from '#lib/server/cdn.ts'
import { publish } from '#lib/server/events.ts'
import { requireRoomOwner } from '#lib/server/utils.ts'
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

		const topic = await db.orm.public.Topic.create({ nameEncrypted, roomId })
		publish({ type: 'topics', roomId })
		return { topicId: topic.id }
	}
)

export const renameTopic = command(
	v.object({ topicId: uuidSchema(), nameEncrypted: encryptedSchema('name') }),
	async ({ topicId, nameEncrypted }) => {
		const { userId } = getLocals()

		const topic = await db.orm.public.Topic.select('roomId').where({ id: topicId }).first()
		if (!topic) error(404, 'Topic not found')
		await requireRoomOwner(userId, topic.roomId)

		await db.orm.public.Topic.where({ id: topicId }).update({ nameEncrypted })
		publish({ type: 'topics', roomId: topic.roomId })
	}
)

export const deleteTopic = command(uuidSchema(), async (id) => {
	const { userId } = getLocals()

	const topic = await db.orm.public.Topic.select('roomId').where({ id }).first()
	if (!topic) error(400, 'Topic is not owned or existent')

	const room = await db.orm.public.Room.first({ id: topic.roomId })
	if (!room || room.ownerId !== userId) error(400, 'Topic is not owned or existent')

	// Collect CDN files before the cascade removes their references
	const messages = await db.orm.public.Message.select('id')
		.where({ topicId: id })
		.include('attachments', a => a.select('fileId'))
		.all()
	const fileIds = messages.flatMap(m => m.attachments.map(a => a.fileId))

	await db.orm.public.Topic.where({ id }).delete()
	publish({ type: 'topics', roomId: topic.roomId })

	destroyLater(async () => {
		for (const fileId of fileIds) await destroyFile(fileId)
	})
})
