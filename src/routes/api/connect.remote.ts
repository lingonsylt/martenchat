import * as v from 'valibot';
import { command, form, query } from '$app/server';
import { encryptedSchema, nonEmptyString, publicKeySchema, uuidSchema } from '#lib/schemas.ts';
import { db } from '../../prisma/db';
import { error } from '@sveltejs/kit';
import { getLocals } from '#lib/server/sessions.ts';
import { generateConnectorCode } from '#lib/server/random.ts';

export const getPublicKey = query(
	v.object({
		code: nonEmptyString()
	}),
	async ({ code }) => {
		const connector = await db.orm.public.UserConnector.select('publicKey').where({ code }).first();
		if (!connector) error(404, 'Code not found');

		return connector.publicKey;

		// Generate fake code here
	}
);

export const createUserConnector = command(
	v.object({
		publicKey: publicKeySchema(),
		privateKeyEncrypted: encryptedSchema('privateKey')
	}),
	async (keys) => {
		const { userId } = getLocals();
		for (let attempt = 0; attempt < 10; attempt++) {
			const code = generateConnectorCode();
			try {
				const connector = await db.orm.public.UserConnector.create({ code, userId, ...keys });

				return { code: connector.code };
			} catch (error) {
				if (error instanceof Error && 'sqlState' in error && error.sqlState === '23505') {
					continue;
				}
				throw error;
			}
		}
		error(500, 'Failed to generate code');
	}
);

export const inviteToRoom = command(
	v.object({
		code: nonEmptyString(),
		roomId: uuidSchema(),
		roomKeyEncrypted: encryptedSchema('symmetricKeyRsa')
	}),
	async ({ code, roomId, roomKeyEncrypted }) => {
		const { userId } = getLocals();

		const room = await db.orm.public.Room.select('ownerId').where({ id: roomId }).first();
		if (!room || room.ownerId !== userId) error(400, 'No owned room with ID');

		const connector = await db.orm.public.UserConnector.select('userId', 'privateKeyEncrypted')
			.where({ code })
			.first();
		if (!connector) {
			console.log('Invalid connector code, failing silently');
			return;
		}

		await db.orm.public.RoomInvite.create({
			userId: connector.userId,
			roomId,
			roomKeyEncrypted,
			privateKeyEncrypted: connector.privateKeyEncrypted,
			sentById: userId,
			codeUsed: code
		});
	}
);

export const getRoomInvites = query(async () => {
	const { userId } = getLocals();

	const invites = await db.orm.public.RoomInvite.select(
		'id',
		'codeUsed',
		'roomKeyEncrypted',
		'privateKeyEncrypted'
	)
		.where({ userId })
		.all();

	return invites;
});

export const declineRoomInvite = form(
	v.object({
		id: uuidSchema()
	}),
	async ({ id }) => {
		const { userId } = getLocals();

		const invite = await db.orm.public.RoomInvite.first({ id, userId });
		if (!invite) error(400, 'Invite does not exist');

		await db.orm.public.RoomInvite.where({ id, userId }).delete();
	}
);

export const acceptRoomInvite = command(
	v.object({
		inviteId: uuidSchema(),
		nameEncrypted: encryptedSchema('name'),
		roomKeyEncrypted: encryptedSchema('symmetricKey')
	}),
	async ({ inviteId, nameEncrypted, roomKeyEncrypted }) => {
		const { userId } = getLocals();

		const invite = await db.orm.public.RoomInvite.first({ id: inviteId });
		if (!invite || invite.userId !== userId) error(404, 'Invite does not exist');

		const room = await db.orm.public.Room.select('id', 'nameEncrypted')
			.where({ id: invite.roomId })
			.first();
		if (!room) error(500, 'Broken invite');

		await db.orm.public.Membership.create({
			userId,
			roomId: invite.roomId,
			nameEncrypted,
			roomKeyEncrypted
		});

		await db.orm.public.RoomInvite.where({ id: inviteId }).delete();

		return room;
	}
);
