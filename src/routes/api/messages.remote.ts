import * as v from "valibot";
import { command, getRequestEvent, query } from "$app/server"
import { encryptedSchema, fileIdSchema, uuidSchema } from "#lib/schemas.ts";
import { getLocals } from "#lib/server/sessions.ts";
import { getMembership, verifyTopicAccess } from "#lib/server/utils.ts";
import { claimUpload, destroyFile, destroyLater } from "#lib/server/cdn.ts";
import { MAX_ATTACHMENTS, MESSAGE_PAGE_SIZE } from "#lib/limits.ts";
import { error } from "@sveltejs/kit";
import { listen, publish, type LiveEvent } from "#lib/server/events.ts";
import { db } from "../../prisma/db";

// Returns the message if the user wrote it. Message.authorId references a Membership, not a User
const getOwnMessage = async (userId: string, messageId: string) => {
	const message = await db.orm.public.Message.select('authorId', 'topicId').where({ id: messageId }).first()
	if (!message?.authorId) error(400, 'Owned message not found')

	const author = await db.orm.public.Membership.select('userId', 'roomId').where({ id: message.authorId }).first()
	if (author?.userId !== userId) error(400, 'Owned message not found')
	return { topicId: message.topicId, roomId: author.roomId, authorMembershipId: message.authorId }
}

// The fields clients get for a message, as returned by the message queries and commands
const messagesOf = (where: { topicId: string } | { id: string }) =>
	db.orm.public.Message
		.where(where)
		.select('id', 'contentEncrypted', 'edited', 'authorId', 'replyToId', 'createdAt', 'updatedAt')
		.include('attachments', a => a.select('id', 'fileId', 'keyEncrypted', 'metaEncrypted'))

// A page of a topic's messages, newest first
const getMessagePage = (topicId: string, offset: number) =>
	messagesOf({ topicId })
		.orderBy(m => m.createdAt.desc())
		.offset(offset)
		.limit(MESSAGE_PAGE_SIZE)
		.all()

const getMessage = async (id: string) => {
	const message = await messagesOf({ id }).first()
	if (!message) error(500, 'Message not found after saving it')
	return message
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
		return getMessage(message.id)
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
		return getMessage(messageId)
	}
)

// Tells the other members that the user is typing. Clients send this at most every few seconds
export const sendTyping = command(uuidSchema(), async (topicId) => {
	const { userId } = getLocals()

	const membership = await getMembership(userId, topicId)
	if (!membership) error(404, 'Topic not found')

	publish({ type: 'typing', roomId: membership.roomId, topicId, membershipId: membership.id })
})

// Returns a hunk of messages, newest first: the newest with offset 0, older ones as the user
// scrolls up. New messages arrive through getLiveMessages
export const getTopicMessages = query(
	v.object({
		topicId: uuidSchema(),
		offset: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0)), 0)
	}),
	async ({ topicId, offset }) => {
		const { userId } = getLocals()

		const hasAccess = await verifyTopicAccess(userId, topicId)
		if (!hasAccess) error(404, 'Topic not found')

		return getMessagePage(topicId, offset)
	}
)

const isTopicMessageEvent = (topicId: string) =>
	(event: LiveEvent): event is Extract<LiveEvent, { type: 'message' }> =>
		event.type === 'message' && event.topicId === topicId

type Message = NonNullable<Awaited<ReturnType<typeof getMessage>>>

// A message by someone else that was sent or edited (with its new content), or deleted
export type MessageChange = { type: 'saved'; message: Message } | { type: 'deleted'; messageId: string }

// Messages other members send, edit or delete in a topic from now on (see messageStore.listenFor).
// The user's own changes are not included: the commands return them
export const getLiveMessages = query.live(
	v.object({ topicId: uuidSchema() }),
	async function* ({ topicId }): AsyncGenerator<MessageChange> {
		const { userId } = getLocals()
		const { signal } = getRequestEvent().request

		const membership = await getMembership(userId, topicId)
		if (!membership) error(404, 'Topic not found')

		const changes = listen(isTopicMessageEvent(topicId), signal)
		try {
			for await (const event of changes) {
				if (event.authorMembershipId === membership.id) continue
				// Checked again on every change: the user may have left the room
				if (!(await verifyTopicAccess(userId, topicId))) error(404, 'Topic not found')

				if (event.action === 'deleted') {
					yield { type: 'deleted', messageId: event.messageId }
				} else {
					const message = await messagesOf({ id: event.messageId }).first()
					// Deleted again in the meantime: its deletion follows
					if (message) yield { type: 'saved', message }
				}
			}
		} finally {
			await changes.return()
		}
	}
)
