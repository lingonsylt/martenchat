import * as v from "valibot";
import { command, query } from "$app/server"
import { encryptedSchema, fileIdSchema, uuidSchema } from "#lib/schemas.ts";
import { getLocals } from "#lib/server/sessions.ts";
import { getMembership, verifyTopicAccess } from "#lib/server/utils.ts";
import { claimUpload, destroyFile, destroyLater } from "#lib/server/cdn.ts";
import { MAX_ATTACHMENTS, MESSAGE_PAGE_SIZE } from "#lib/limits.ts";
import { error } from "@sveltejs/kit";
import { publish } from "#lib/server/events.ts";
import { db } from "../../prisma/db";

// Returns the message if the user wrote it. Message.authorId references a Membership, not a User
const getOwnMessage = async (userId: string, messageId: string) => {
	const message = await db.orm.public.Message.select('authorId', 'topicId').where({ id: messageId }).first()
	if (!message?.authorId) error(400, 'Owned message not found')

	const author = await db.orm.public.Membership.select('userId', 'roomId').where({ id: message.authorId }).first()
	if (author?.userId !== userId) error(400, 'Owned message not found')
	return { topicId: message.topicId, roomId: author.roomId, authorMembershipId: message.authorId }
}

export const sendMessage = command(
	v.object({
		contentEncrypted: encryptedSchema('message'),
		topicId: uuidSchema(),
		replyToId: v.optional(uuidSchema()),
		attachments: v.optional(v.pipe(
			v.array(v.object({
				fileId: fileIdSchema(),
				keyEncrypted: encryptedSchema('symmetricKey'),
				metaEncrypted: encryptedSchema('fileMeta')
			})),
			v.maxLength(MAX_ATTACHMENTS, `At most ${MAX_ATTACHMENTS} attachments per message`)
		), [])
	}),
	async ({ contentEncrypted, topicId, replyToId, attachments }) => {
		const { userId } = getLocals()

		const membership = await getMembership(userId, topicId)
		if (!membership) error(400, 'Topic does not exist')

		if (replyToId) {
			const replyTo = await db.orm.public.Message.first({ id: replyToId, topicId })
			if (!replyTo) error(400, 'Replying to nonexistent message')
		}

		for (const attachment of attachments) {
			if (!(await claimUpload(userId, attachment.fileId))) error(400, 'Invalid attachment')
		}

		const message = await db.orm.public.Message.create({ contentEncrypted, authorId: membership.id, topicId, replyToId })

		for (const attachment of attachments) {
			await db.orm.public.Attachment.create({ ...attachment, messageId: message.id })
		}

		await db.orm.public.Topic.where({ id: topicId }).update({ lastMessageAt: message.createdAt })
		publish({ type: 'message', action: 'created', roomId: membership.roomId, topicId, messageId: message.id, authorMembershipId: membership.id })
	}
)

export const deleteMessage = command(uuidSchema(), async (id) => {
	const { userId } = getLocals()

	const { topicId, roomId, authorMembershipId } = await getOwnMessage(userId, id)

	const attachments = await db.orm.public.Attachment.select('fileId').where({ messageId: id }).all()
	await db.orm.public.Message.where({ id }).delete()
	publish({ type: 'message', action: 'deleted', roomId, topicId, messageId: id, authorMembershipId })

	destroyLater(async () => {
		for (const { fileId } of attachments) await destroyFile(fileId)
	})
})

export const editMessage = command(
	v.object({
		messageId: uuidSchema(),
		contentEncrypted: encryptedSchema('message')
	}),
	async ({ messageId, contentEncrypted }) => {
		const { userId } = getLocals()

		const { topicId, roomId, authorMembershipId } = await getOwnMessage(userId, messageId)

		await db.orm.public.Message.where({ id: messageId }).update({ contentEncrypted, edited: true })
		publish({ type: 'message', action: 'edited', roomId, topicId, messageId, authorMembershipId })
	}
)

// Tells the other members that the user is typing. Clients send this at most every few seconds
export const sendTyping = command(uuidSchema(), async (topicId) => {
	const { userId } = getLocals()

	const membership = await getMembership(userId, topicId)
	if (!membership) error(404, 'Topic not found')

	publish({ type: 'typing', roomId: membership.roomId, topicId, membershipId: membership.id })
})

// Returns a page of messages, newest first
export const getTopicMessages = query(
	v.object({
		topicId: uuidSchema(),
		offset: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0)), 0)
	}),
	async ({ topicId, offset }) => {
		const { userId } = getLocals()

		const hasAccess = await verifyTopicAccess(userId, topicId)
		if (!hasAccess) error(404, 'Topic not found')

		const messages = await db.orm.public.Message
			.where({ topicId }).
			select('id', 'contentEncrypted', 'edited', 'authorId', 'replyToId', 'createdAt', 'updatedAt')
			.include('attachments', a => a.select('id', 'fileId', 'keyEncrypted', 'metaEncrypted'))
			.orderBy(m => m.createdAt.desc())
			.offset(offset)
			.limit(MESSAGE_PAGE_SIZE)
			.all()

		return messages
	}
)
