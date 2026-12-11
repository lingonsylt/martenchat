import { getLocals, hashOf, listUserSessions } from "#lib/server/sessions.ts";
import { command, query } from "$app/server";
import { error } from "@sveltejs/kit";
import * as v from "valibot";
import { db } from "../../prisma/db";
import { createUploadTicket, destroyAvatarsIfUnreferenced, destroyLater, getFileBaseUrl } from "#lib/server/cdn.ts";
import { consumeConnectorUse, requireNotBanned, validateAvatar } from "#lib/server/utils.ts";
import { publish } from "#lib/server/events.ts";
import { encryptedSchema, optionalAvatarSchema, usesLeftSchema, uuidSchema, connectorCodeSchema } from "#lib/schemas.ts";
import { createWithConnectorCode } from "#lib/server/random.ts";

export const getAccountData = query(async () => {
	const { userId } = getLocals()
	const user = await db.orm.public.User
		.select('id', 'accountNumber', 'nameEncrypted', 'publicKey', 'privateKeyEncrypted', 'avatarFileId', 'avatarKeyEncrypted')
		.where({ id: userId })
		.first()
	if (!user) error(404, 'User not found')
	return user
})

// Base URL encrypted files are downloaded from (null when the CDN is not configured)
export const getFileBase = query(async () => {
	getLocals()
	return getFileBaseUrl()
})

export const requestUpload = command(async () => {
	const { userId } = getLocals()
	return createUploadTicket(userId)
})

export const updateProfile = command(
	v.object({
		nameEncrypted: v.optional(encryptedSchema('name')),
		avatar: optionalAvatarSchema()
	}),
	async ({ nameEncrypted, avatar }) => {
		const { userId } = getLocals()

		const user = await db.orm.public.User.select('avatarFileId').where({ id: userId }).first()
		if (!user) error(404, 'User not found')

		if (avatar) await validateAvatar(userId, avatar)

		await db.orm.public.User.where({ id: userId }).update({
			...(nameEncrypted ? { nameEncrypted } : {}),
			...(avatar !== undefined
				? { avatarFileId: avatar?.fileId ?? null, avatarKeyEncrypted: avatar?.keyEncrypted ?? null }
				: {})
		})
		publish({ type: 'account', userId })

		if (avatar !== undefined && user.avatarFileId && user.avatarFileId !== avatar?.fileId) {
			const oldFileId = user.avatarFileId
			destroyLater(() => destroyAvatarsIfUnreferenced([oldFileId]))
		}
	}
)

// Stores the user's RSA key pair. Only allowed once, as replacing it would make pending
// invites undecryptable
export const setKeyPair = command(
	v.object({
		publicKey: encryptedSchema('publicKey'),
		privateKeyEncrypted: encryptedSchema('privateKey')
	}),
	async ({ publicKey, privateKeyEncrypted }) => {
		const { userId } = getLocals()

		const user = await db.orm.public.User.select('publicKey').where({ id: userId }).first()
		if (!user) error(404, 'User not found')
		if (user.publicKey) error(409, 'Key pair already exists')

		await db.orm.public.User.where({ id: userId }).update({ publicKey, privateKeyEncrypted })
	}
)

// Sessions

export const getSessions = query(async () => {
	const { userId, sessionToken } = getLocals()
	const currentId = hashOf(sessionToken)

	const sessions = await listUserSessions(userId)
	return sessions.map((session) => ({ ...session, current: session.id === currentId }))
})

// User connectors

export const getUserConnectors = query(async () => {
	const { userId } = getLocals()
	return db.orm.public.UserConnector
		.select('id', 'code', 'usesLeft', 'createdAt')
		.where({ userId })
		.orderBy(c => c.createdAt.desc())
		.all()
})

export const createUserConnector = command(
	v.object({ usesLeft: usesLeftSchema() }),
	async ({ usesLeft }) => {
		const { userId } = getLocals()

		const user = await db.orm.public.User.select('publicKey').where({ id: userId }).first()
		if (!user?.publicKey) error(409, 'Your encryption keys are not set up yet, try again in a moment')

		const connector = await createWithConnectorCode((code) =>
			db.orm.public.UserConnector.create({ code, userId, usesLeft })
		)
		publish({ type: 'account', userId })
		return { id: connector.id, code: connector.code }
	}
)

export const deleteUserConnector = command(uuidSchema(), async (id) => {
	const { userId } = getLocals()

	const connector = await db.orm.public.UserConnector.first({ id, userId })
	if (!connector) error(404, 'Connector not found')

	await db.orm.public.UserConnector.where({ id }).delete()
	publish({ type: 'account', userId })
})

// Used by a room owner to look up the public key behind a UserConnector
export const resolveUserConnector = command(connectorCodeSchema(), async (code) => {
	getLocals()

	const connector = await db.orm.public.UserConnector.select('userId').where({ code }).first()
	if (!connector) error(404, 'Connector not found or used up')

	const user = await db.orm.public.User.select('publicKey').where({ id: connector.userId }).first()
	if (!user?.publicKey) error(404, 'Connector not found or used up')

	return { publicKey: user.publicKey }
})

// Invites

export const getInvites = query(async () => {
	const { userId } = getLocals()
	return db.orm.public.RoomInvite
		.select('id', 'roomKeyEncrypted', 'createdAt')
		.where({ userId })
		.include('room', r => r.select('id', 'nameEncrypted'))
		.orderBy(i => i.createdAt.desc())
		.all()
})

export const acceptInvite = command(
	v.object({
		inviteId: uuidSchema(),
		nameEncrypted: encryptedSchema('name'),
		roomKeyEncrypted: encryptedSchema('symmetricKey'),
		avatar: optionalAvatarSchema()
	}),
	async ({ inviteId, nameEncrypted, roomKeyEncrypted, avatar }) => {
		const { userId } = getLocals()

		const invite = await db.orm.public.RoomInvite.first({ id: inviteId, userId })
		if (!invite) error(404, 'Invite not found')

		const existing = await db.orm.public.Membership.first({ roomId: invite.roomId, userId })
		if (!existing) {
			await requireNotBanned(userId, invite.roomId)
			if (avatar) await validateAvatar(userId, avatar)

			await db.orm.public.Membership.create({
				roomId: invite.roomId,
				userId,
				nameEncrypted,
				roomKeyEncrypted,
				avatarFileId: avatar?.fileId ?? null,
				avatarKeyEncrypted: avatar?.keyEncrypted ?? null
			})
		}

		await db.orm.public.RoomInvite.where({ id: inviteId }).delete()
		publish(
			{ type: 'room', roomId: invite.roomId },
			{ type: 'memberships', userId },
			{ type: 'invites', userId }
		)
		return { roomId: invite.roomId }
	}
)

export const declineInvite = command(uuidSchema(), async (inviteId) => {
	const { userId } = getLocals()

	const invite = await db.orm.public.RoomInvite.first({ id: inviteId, userId })
	if (!invite) error(404, 'Invite not found')

	await db.orm.public.RoomInvite.where({ id: inviteId }).delete()
	publish({ type: 'invites', userId })
})

// The user's own pending join requests (see RoomConnector.requiresApproval)
export const getMyJoinRequests = query(async () => {
	const { userId } = getLocals()
	return db.orm.public.JoinRequest
		.select('id', 'roomKeyEncrypted', 'createdAt')
		.where({ userId })
		.include('room', r => r.select('id', 'nameEncrypted'))
		.orderBy(r => r.createdAt.desc())
		.all()
})

export const cancelJoinRequest = command(uuidSchema(), async (requestId) => {
	const { userId } = getLocals()

	const request = await db.orm.public.JoinRequest.first({ id: requestId, userId })
	if (!request) error(404, 'Join request not found')

	await db.orm.public.JoinRequest.where({ id: requestId }).delete()
	publish({ type: 'room', roomId: request.roomId })
	destroyLater(() => destroyAvatarsIfUnreferenced([request.avatarFileId]))
})

// Used by room owners: invite the user behind a UserConnector
export const inviteWithConnector = command(
	v.object({
		roomId: uuidSchema(),
		code: connectorCodeSchema(),
		roomKeyEncrypted: encryptedSchema('symmetricKeyRsa')
	}),
	async ({ roomId, code, roomKeyEncrypted }) => {
		const { userId } = getLocals()

		const room = await db.orm.public.Room.first({ id: roomId })
		if (!room || room.ownerId !== userId) error(403, 'Only the room owner can invite users')

		const connector = await db.orm.public.UserConnector.first({ code })
		if (!connector) error(404, 'Connector not found or used up')

		const membership = await db.orm.public.Membership.first({ roomId, userId: connector.userId })
		if (membership) error(409, 'This user is already a member of the room')

		const invite = await db.orm.public.RoomInvite.first({ roomId, userId: connector.userId })
		if (invite) error(409, 'This user has already been invited')

		const ban = await db.orm.public.RoomBan.first({ roomId, userId: connector.userId })
		if (ban) error(403, 'This user was removed from the room by votes and cannot be invited')

		await db.orm.public.RoomInvite.create({ roomId, userId: connector.userId, roomKeyEncrypted })
		await consumeConnectorUse('UserConnector', connector)
		publish({ type: 'invites', userId: connector.userId }, { type: 'account', userId: connector.userId })
	}
)
