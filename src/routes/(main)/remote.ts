import { encryptedSchema, uuidSchema } from "#lib/schemas.ts";
import { getLocals } from "#lib/server/sessions.ts";
import { command, query } from "$app/server";
import { error } from "@sveltejs/kit";
import { db } from "../../prisma/db";
import * as v from "valibot";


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

export const getTopicMessages = query(
	v.object({
		topicId: uuidSchema(),
		offset: v.optional(v.pipe(v.number(), v.safeInteger()), 0)
	}),
	async ({ topicId, offset }) => {
		const { userId } = getLocals()

		const hasAccess = await verifyTopicAccess(userId, topicId)
		if (!hasAccess) error(404, 'Topic not found')

		const messages = await db.orm.public.Message
			.where({ topicId }).
			select('id', 'contentEncrypted', 'authorId', 'replyToId', 'createdAt', 'updatedAt')
			.orderBy(m => m.createdAt.desc())
			.offset(offset)
			.limit(20)
			.all()

		return messages
	}
)

export const sendMessage = command(
	v.object({
		contentEncrypted: encryptedSchema('message'),
		topicId: uuidSchema(),
		replyToId: v.optional(uuidSchema())
	}),
	async ({ contentEncrypted, topicId, replyToId }) => {
		const { userId } = getLocals()

		const hasAccess = await verifyTopicAccess(userId, topicId)
		if (!hasAccess) error(400, 'Topic does not exist')

		if (replyToId) {
			const replyTo = await db.orm.public.Message.first({ id: replyToId, topicId })
			if (!replyTo) error(400, 'Replying to nonexistent message')
		}

		await db.orm.public.Message.create({ contentEncrypted, authorId: userId, topicId, replyToId })
	}
)

const verifyTopicAccess = async (userId: string, topicId: string) => {
	const topic = await db.orm.public.Topic.where({ id: topicId }).select('roomId').first()
	if (!topic) return false

	const membership = db.orm.public.Membership.first({ roomId: topic.roomId, userId })
	if (!membership) return false

	return true
}
