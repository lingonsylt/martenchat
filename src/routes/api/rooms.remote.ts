import { encryptedSchema, optionalAvatarSchema, usesLeftSchema, uuidSchema, verifierSchema, connectorCodeSchema } from '#lib/schemas.ts'
import { createWithConnectorCode } from '#lib/server/random.ts'
import { getLocals } from '#lib/server/sessions.ts'
import { consumeConnectorUse, requireNotBanned, requireRoomMembership, requireRoomOwner, validateAvatar } from '#lib/server/utils.ts'
import { destroyAvatarsIfUnreferenced, destroyFile, destroyLater } from '#lib/server/cdn.ts'
import { publish, roomMemberEvents } from '#lib/server/events.ts'
import { command, query } from '$app/server'
import { SHA256 } from 'bun'
import * as v from 'valibot'
import { db } from '../../prisma/db'
import { error } from '@sveltejs/kit'
import { requiredReporters } from '#lib/contract.ts'

const hashVerifier = (verifier: string) => SHA256.hash(verifier.toLowerCase(), 'hex')

export const createRoom = command(
	v.object({
		roomNameEncrypted: encryptedSchema('name'),
		ownerNameEncrypted: encryptedSchema('name'),
		roomKeyForOwner: encryptedSchema('symmetricKey'),
		ownerAvatar: optionalAvatarSchema()
	}),
	async ({ roomNameEncrypted, ownerNameEncrypted, roomKeyForOwner, ownerAvatar }) => {
		const { userId } = getLocals()

		if (ownerAvatar) await validateAvatar(userId, ownerAvatar)

		const room = await db.orm.public.Room.create({
			nameEncrypted: roomNameEncrypted,
			ownerId: userId
		})

		await db.orm.public.Membership.create({
			roomId: room.id,
			userId,
			nameEncrypted: ownerNameEncrypted,
			roomKeyEncrypted: roomKeyForOwner,
			avatarFileId: ownerAvatar?.fileId ?? null,
			avatarKeyEncrypted: ownerAvatar?.keyEncrypted ?? null
		})

		publish({ type: 'memberships', userId })
		return { roomId: room.id }
	}
)

export const deleteRoom = command(uuidSchema(), async (id) => {
	const { userId } = getLocals()
	await requireRoomOwner(userId, id)

	// Collect CDN files before the cascade removes their references
	const topics = await db.orm.public.Topic.select('id').where({ roomId: id }).all()
	const attachmentFileIds: string[] = []
	for (const topic of topics) {
		const messages = await db.orm.public.Message.select('id')
			.where({ topicId: topic.id })
			.include('attachments', a => a.select('fileId'))
			.all()
		for (const message of messages) attachmentFileIds.push(...message.attachments.map(a => a.fileId))
	}
	const memberships = await db.orm.public.Membership.select('avatarFileId').where({ roomId: id }).all()
	const joinRequests = await db.orm.public.JoinRequest.select('avatarFileId').where({ roomId: id }).all()

	const events = await roomMemberEvents(id)
	await db.orm.public.Room.where({ id }).delete()
	publish(...events)

	destroyLater(async () => {
		for (const fileId of attachmentFileIds) await destroyFile(fileId)
		await destroyAvatarsIfUnreferenced([...memberships, ...joinRequests].map(m => m.avatarFileId))
	})
})

export const getRoom = query(uuidSchema(), async (roomId) => {
	const { userId } = getLocals()

	const membership = await db.orm.public.Membership.first({ roomId, userId })
	if (!membership) error(404, 'Room not found')

	const room = await db.orm.public.Room
		.select('id', 'nameEncrypted', 'ownerId')
		.where({ id: roomId })
		.include('topics', t => t.select('id', 'nameEncrypted', 'lastMessageAt', 'createdAt').orderBy(t => t.createdAt.asc()))
		.include('memberships', m => m
			.select('id', 'nameEncrypted', 'userId', 'avatarFileId', 'avatarKeyEncrypted', 'createdAt')
			.orderBy(m => m.createdAt.asc()))
		.first()

	if (!room) error(404, 'Room not found')

	// Contract violation reports per member, shown to everyone in the room
	const reports = await db.orm.public.Report.select('targetUserId').where({ roomId }).all()
	const reportCounts = new Map<string, number>()
	for (const { targetUserId } of reports) reportCounts.set(targetUserId, (reportCounts.get(targetUserId) ?? 0) + 1)

	// Pending join requests, only for the owner (see RoomConnector.requiresApproval)
	const joinRequests = room.ownerId === userId
		? await db.orm.public.JoinRequest
			.select('id', 'nameEncrypted', 'avatarFileId', 'avatarKeyEncrypted', 'createdAt')
			.where({ roomId })
			.orderBy(r => r.createdAt.asc())
			.all()
		: []

	// Members removed by votes, for the owner to allow back
	const bans = room.ownerId === userId
		? await db.orm.public.RoomBan
			.select('id', 'nameEncrypted', 'createdAt')
			.where({ roomId })
			.orderBy(b => b.createdAt.desc())
			.all()
		: []

	const { ownerId, memberships, ...rest } = room
	return {
		...rest,
		joinRequests,
		bans,
		isOwner: ownerId === userId,
		myMembershipId: membership.id,
		reportsNeeded: requiredReporters(memberships.length),
		memberships: memberships.map(({ userId: memberUserId, ...member }) => ({
			...member,
			isOwner: memberUserId === ownerId,
			reportCount: reportCounts.get(memberUserId) ?? 0
		}))
	}
})

export const updateMembershipProfile = command(
	v.object({
		roomId: uuidSchema(),
		nameEncrypted: v.optional(encryptedSchema('name')),
		avatar: optionalAvatarSchema()
	}),
	async ({ roomId, nameEncrypted, avatar }) => {
		const { userId } = getLocals()
		const membership = await requireRoomMembership(userId, roomId)

		if (avatar) await validateAvatar(userId, avatar)

		await db.orm.public.Membership.where({ id: membership.id }).update({
			...(nameEncrypted ? { nameEncrypted } : {}),
			...(avatar !== undefined
				? { avatarFileId: avatar?.fileId ?? null, avatarKeyEncrypted: avatar?.keyEncrypted ?? null }
				: {})
		})

		publish({ type: 'room', roomId })

		if (avatar !== undefined && membership.avatarFileId && membership.avatarFileId !== avatar?.fileId) {
			const oldFileId = membership.avatarFileId
			destroyLater(() => destroyAvatarsIfUnreferenced([oldFileId]))
		}
	}
)

export const leaveRoom = command(uuidSchema(), async (roomId) => {
	const { userId } = getLocals()
	const membership = await requireRoomMembership(userId, roomId)

	const room = await db.orm.public.Room.first({ id: roomId })
	if (room?.ownerId === userId) error(400, 'The owner cannot leave the room, delete it instead')

	await db.orm.public.Membership.where({ id: membership.id }).delete()
	publish({ type: 'room', roomId }, { type: 'memberships', userId })
	destroyLater(() => destroyAvatarsIfUnreferenced([membership.avatarFileId]))
})

// Removes another member from the room. Unlike removal by votes, this does not ban the user
// from the room or count towards a platform ban
export const removeMember = command(uuidSchema(), async (membershipId) => {
	const { userId } = getLocals()

	const membership = await db.orm.public.Membership.first({ id: membershipId })
	if (!membership) error(404, 'Member not found')
	await requireRoomOwner(userId, membership.roomId)
	if (membership.userId === userId) error(400, 'The owner cannot leave the room, delete it instead')

	await db.orm.public.Membership.where({ id: membershipId }).delete()
	await db.orm.public.Report.where({ roomId: membership.roomId, targetUserId: membership.userId }).delete()
	// 'removed' first, so the removed user leaves the room before anything refreshes it
	publish(
		{ type: 'removed', userId: membership.userId, roomId: membership.roomId, reason: 'owner' },
		{ type: 'room', roomId: membership.roomId }
	)
	destroyLater(() => destroyAvatarsIfUnreferenced([membership.avatarFileId]))
})

export const renameRoom = command(
	v.object({ roomId: uuidSchema(), nameEncrypted: encryptedSchema('name') }),
	async ({ roomId, nameEncrypted }) => {
		const { userId } = getLocals()
		await requireRoomOwner(userId, roomId)

		await db.orm.public.Room.where({ id: roomId }).update({ nameEncrypted })
		// The name is shown in everyone's room list too
		publish({ type: 'room', roomId }, ...(await roomMemberEvents(roomId)))
	}
)

// Makes another member the owner. The room key stays the same, and the new owner can read the
// room connector secrets as they are encrypted with it
export const transferOwnership = command(
	v.object({ roomId: uuidSchema(), membershipId: uuidSchema() }),
	async ({ roomId, membershipId }) => {
		const { userId } = getLocals()
		await requireRoomOwner(userId, roomId)

		const target = await db.orm.public.Membership.first({ id: membershipId, roomId })
		if (!target) error(404, 'Member not found')
		if (target.userId === userId) error(400, 'You already own this room')

		await db.orm.public.Room.where({ id: roomId }).update({ ownerId: target.userId })
		// Reports against the new owner no longer count: owners cannot be voted out
		await db.orm.public.Report.where({ roomId, targetUserId: target.userId }).delete()
		publish({ type: 'room', roomId })
	}
)

// Room connectors

export const getRoomConnectors = query(uuidSchema(), async (roomId) => {
	const { userId } = getLocals()
	await requireRoomOwner(userId, roomId)

	return db.orm.public.RoomConnector
		.select('id', 'code', 'usesLeft', 'requiresApproval', 'secretEncrypted', 'createdAt')
		.where({ roomId })
		.orderBy(c => c.createdAt.desc())
		.all()
})

export const createRoomConnector = command(
	v.object({
		roomId: uuidSchema(),
		roomKeyEncrypted: encryptedSchema('symmetricKey'),
		verifier: verifierSchema(),
		secretEncrypted: encryptedSchema('connectorSecret'),
		usesLeft: usesLeftSchema(),
		requiresApproval: v.optional(v.boolean(), false)
	}),
	async ({ roomId, roomKeyEncrypted, verifier, secretEncrypted, usesLeft, requiresApproval }) => {
		const { userId } = getLocals()
		await requireRoomOwner(userId, roomId)

		const connector = await createWithConnectorCode((code) =>
			db.orm.public.RoomConnector.create({
				code,
				roomId,
				roomKeyEncrypted,
				verifierHash: hashVerifier(verifier),
				secretEncrypted,
				usesLeft,
				requiresApproval
			})
		)
		return { id: connector.id, code: connector.code }
	}
)

export const deleteRoomConnector = command(uuidSchema(), async (id) => {
	const { userId } = getLocals()

	const connector = await db.orm.public.RoomConnector.first({ id })
	if (!connector) error(404, 'Connector not found')
	await requireRoomOwner(userId, connector.roomId)

	await db.orm.public.RoomConnector.where({ id }).delete()
})

// Join requests

const requireJoinRequest = async (userId: string, requestId: string) => {
	const request = await db.orm.public.JoinRequest.first({ id: requestId })
	if (!request) error(404, 'Join request not found')
	await requireRoomOwner(userId, request.roomId)
	return request
}

export const approveJoinRequest = command(uuidSchema(), async (requestId) => {
	const { userId } = getLocals()
	const request = await requireJoinRequest(userId, requestId)
	await requireNotBannedUser(request.userId, request.roomId)

	await db.orm.public.JoinRequest.where({ id: requestId }).delete()
	const existing = await db.orm.public.Membership.first({ roomId: request.roomId, userId: request.userId })
	if (!existing) {
		await db.orm.public.Membership.create({
			roomId: request.roomId,
			userId: request.userId,
			nameEncrypted: request.nameEncrypted,
			roomKeyEncrypted: request.roomKeyEncrypted,
			avatarFileId: request.avatarFileId,
			avatarKeyEncrypted: request.avatarKeyEncrypted
		})
	}
	await db.orm.public.RoomInvite.where({ roomId: request.roomId, userId: request.userId }).delete()

	publish(
		{ type: 'room', roomId: request.roomId },
		{ type: 'memberships', userId: request.userId },
		{ type: 'invites', userId: request.userId },
		{ type: 'joinRequest', userId: request.userId, roomId: request.roomId, approved: true }
	)
})

export const declineJoinRequest = command(uuidSchema(), async (requestId) => {
	const { userId } = getLocals()
	const request = await requireJoinRequest(userId, requestId)

	await db.orm.public.JoinRequest.where({ id: requestId }).delete()
	publish(
		{ type: 'room', roomId: request.roomId },
		{ type: 'joinRequest', userId: request.userId, roomId: request.roomId, approved: false }
	)
	destroyLater(() => destroyAvatarsIfUnreferenced([request.avatarFileId]))
})

// Lets a user removed by votes join again. The removal no longer counts towards a platform ban
export const liftRoomBan = command(uuidSchema(), async (banId) => {
	const { userId } = getLocals()

	const ban = await db.orm.public.RoomBan.first({ id: banId })
	if (!ban) error(404, 'Ban not found')
	await requireRoomOwner(userId, ban.roomId)

	await db.orm.public.RoomBan.where({ id: banId }).delete()
	publish({ type: 'room', roomId: ban.roomId })
})

// Checked when approving: the user may have been voted out after asking
const requireNotBannedUser = async (userId: string, roomId: string) => {
	const ban = await db.orm.public.RoomBan.first({ roomId, userId })
	if (ban) error(403, 'This user was removed from the room by votes and cannot join it again')
}

const requireRoomConnector = async (code: string, verifier: string) => {
	const connector = await db.orm.public.RoomConnector.first({ code })
	if (!connector || connector.verifierHash !== hashVerifier(verifier)) {
		error(404, 'Connector not found or used up')
	}
	return connector
}

// Returns what a user needs to decrypt the room key and room name before joining
export const previewRoomConnector = command(
	v.object({ code: connectorCodeSchema(), verifier: verifierSchema() }),
	async ({ code, verifier }) => {
		const { userId } = getLocals()
		const connector = await requireRoomConnector(code, verifier)

		const room = await db.orm.public.Room.select('id', 'nameEncrypted').where({ id: connector.roomId }).first()
		if (!room) error(404, 'Connector not found or used up')

		const membership = await db.orm.public.Membership.first({ roomId: room.id, userId })
		if (!membership) await requireNotBanned(userId, room.id)
		const request = await db.orm.public.JoinRequest.first({ roomId: room.id, userId })

		return {
			roomId: room.id,
			roomNameEncrypted: room.nameEncrypted,
			roomKeyEncrypted: connector.roomKeyEncrypted,
			alreadyMember: !!membership,
			alreadyRequested: !!request,
			requiresApproval: connector.requiresApproval
		}
	}
)

export const joinRoom = command(
	v.object({
		code: connectorCodeSchema(),
		verifier: verifierSchema(),
		nameEncrypted: encryptedSchema('name'),
		roomKeyEncrypted: encryptedSchema('symmetricKey'),
		avatar: optionalAvatarSchema()
	}),
	async ({ code, verifier, nameEncrypted, roomKeyEncrypted, avatar }) => {
		const { userId } = getLocals()
		const connector = await requireRoomConnector(code, verifier)

		const existing = await db.orm.public.Membership.first({ roomId: connector.roomId, userId })
		if (existing) error(409, 'You are already a member of this room')
		await requireNotBanned(userId, connector.roomId)

		if (avatar) await validateAvatar(userId, avatar)

		if (connector.requiresApproval) {
			const request = await db.orm.public.JoinRequest.first({ roomId: connector.roomId, userId })
			if (request) error(409, 'You already asked to join this room')

			await db.orm.public.JoinRequest.create({
				roomId: connector.roomId,
				userId,
				nameEncrypted,
				roomKeyEncrypted,
				avatarFileId: avatar?.fileId ?? null,
				avatarKeyEncrypted: avatar?.keyEncrypted ?? null
			})
			await consumeConnectorUse('RoomConnector', connector)
			// The owner sees requests with the room
			publish({ type: 'room', roomId: connector.roomId })
			return { roomId: connector.roomId, pending: true }
		}

		await db.orm.public.Membership.create({
			roomId: connector.roomId,
			userId,
			nameEncrypted,
			roomKeyEncrypted,
			avatarFileId: avatar?.fileId ?? null,
			avatarKeyEncrypted: avatar?.keyEncrypted ?? null
		})
		await consumeConnectorUse('RoomConnector', connector)

		// A pending invite to the same room is no longer needed
		await db.orm.public.RoomInvite.where({ roomId: connector.roomId, userId }).delete()

		publish(
			{ type: 'room', roomId: connector.roomId },
			{ type: 'memberships', userId },
			{ type: 'invites', userId }
		)

		return { roomId: connector.roomId, pending: false }
	}
)
