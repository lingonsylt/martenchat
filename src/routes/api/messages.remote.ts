import * as v from 'valibot';
import { command, form, query } from '$app/server';
import { encryptedSchema, uuidSchema } from '#lib/schemas.ts';
import { getLocals } from '#lib/server/sessions.ts';
import { getMembership, verifyTopicAccess } from '#lib/server/utils.ts';
import { error } from '@sveltejs/kit';
import { db } from '../../prisma/db';
import { emit, listen } from '#lib/server/events.ts';

export const getLiveMessages = query.live(
	v.object({
		topicId: uuidSchema()
	}),
	async function* ({ topicId }) {
		const { userId } = getLocals();

		const membership = await getMembership(userId, topicId);
		if (!membership) error(404, 'Topic does not exist');

		for await (const message of listen('newMessage', topicId)) {
			if (message.authorId !== membership.id) yield message;
		}
	}
);

export const sendMessage = command(
	v.object({
		contentEncrypted: encryptedSchema('message'),
		topicId: uuidSchema(),
		replyToId: v.optional(uuidSchema())
	}),
	async ({ contentEncrypted, topicId, replyToId }) => {
		const { userId } = getLocals();

		const membership = await getMembership(userId, topicId);
		if (!membership) error(400, 'Topic does not exist');

		if (replyToId) {
			const replyTo = await db.orm.public.Message.first({ id: replyToId, topicId });
			if (!replyTo) error(400, 'Replying to nonexistent message');
		}

		const message = await db.orm.public.Message.create({
			contentEncrypted,
			authorId: membership.id,
			topicId,
			replyToId
		});

		emit('newMessage', topicId, message);

		return message;
	}
);

export const deleteMessage = form(
	v.object({
		id: uuidSchema()
	}),
	async ({ id }) => {
		const { userId } = getLocals();

		const message = await db.orm.public.Message.first({ id });
		if (!message || message.authorId !== userId) error(400, 'Owned message not found');

		await db.orm.public.Message.where({ id }).delete();
	}
);

export const editMessage = command(
	v.object({
		messageId: uuidSchema(),
		contentEncrypted: encryptedSchema('message')
	}),
	async ({ messageId, contentEncrypted }) => {
		const { userId } = getLocals();

		const message = await db.orm.public.Message.first({ id: messageId });
		if (!message) error(404, 'Message not found');

		const membership = await getMembership(userId, message.topicId);
		if (!membership) error(404, 'Message not found');

		if (message.authorId !== membership.id) error(400, 'You do not own this message');

		const newMessage = await db.orm.public.Message.where({ id: messageId }).update({
			contentEncrypted,
			edited: true
		});
		if (!newMessage) error(500, 'Internal error when editing message');

		return newMessage;
	}
);

export const getTopicMessages = query(
	v.object({
		topicId: uuidSchema(),
		offset: v.optional(v.pipe(v.number(), v.safeInteger()), 0)
	}),
	async ({ topicId, offset }) => {
		const { userId } = getLocals();

		const hasAccess = await verifyTopicAccess(userId, topicId);
		if (!hasAccess) error(404, 'Topic not found');

		const messages = await db.orm.public.Message.where({ topicId })
			.select(
				'id',
				'topicId',
				'contentEncrypted',
				'edited',
				'authorId',
				'replyToId',
				'createdAt',
				'updatedAt'
			)
			.orderBy((m) => m.createdAt.desc())
			.offset(offset)
			.limit(20)
			.all();

		return messages;
	}
);
