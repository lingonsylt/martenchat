import { error } from "@sveltejs/kit"
import { db } from "../../prisma/db"
import { claimUpload } from "./cdn"

export const verifyTopicAccess = async (userId: string, topicId: string) => {
	const topic = await db.orm.public.Topic.where({ id: topicId }).select('roomId').first()
	if (!topic) return false

	const membership = await db.orm.public.Membership.first({ roomId: topic.roomId, userId })
	if (!membership) return false

	return true
}

export const getMembership = async (userId: string, topicId: string) => {
	const topic = await db.orm.public.Topic.where({ id: topicId }).select('roomId').first()
	if (!topic) return null

	const membership = await db.orm.public.Membership.first({ roomId: topic.roomId, userId })
	return membership
}

export const requireRoomOwner = async (userId: string, roomId: string) => {
	const room = await db.orm.public.Room.first({ id: roomId })
	if (!room || room.ownerId !== userId) error(403, 'Only the room owner can do this')
	return room
}

// Users removed from a room by votes cannot join it again
export const requireNotBanned = async (userId: string, roomId: string) => {
	const ban = await db.orm.public.RoomBan.first({ roomId, userId })
	if (ban) error(403, 'You were removed from this room and cannot join it again')
}

export const requireRoomMembership = async (userId: string, roomId: string) => {
	const membership = await db.orm.public.Membership.first({ roomId, userId })
	if (!membership) error(404, 'Room not found')
	return membership
}

export interface AvatarInput {
	fileId: string
	keyEncrypted: Uint8Array
}

// Validates an avatar file that is being attached to a user or membership. The file must either
// be a fresh upload by this user, or the user's own profile avatar (when copying the profile)
export const validateAvatar = async (userId: string, avatar: AvatarInput) => {
	const user = await db.orm.public.User.select('avatarFileId').where({ id: userId }).first()
	if (user?.avatarFileId && user.avatarFileId === avatar.fileId) return

	if (!(await claimUpload(userId, avatar.fileId))) error(400, 'Invalid avatar file')
}

// Consumes one use of a connector. Connectors without a usage limit are kept,
// connectors that run out of uses are deleted
export const consumeConnectorUse = async (
	model: 'UserConnector' | 'RoomConnector',
	connector: { id: string; usesLeft: number | null }
) => {
	if (connector.usesLeft === null) return

	const remaining = connector.usesLeft - 1
	if (model === 'UserConnector') {
		if (remaining <= 0) await db.orm.public.UserConnector.where({ id: connector.id }).delete()
		else await db.orm.public.UserConnector.where({ id: connector.id }).update({ usesLeft: remaining })
	} else {
		if (remaining <= 0) await db.orm.public.RoomConnector.where({ id: connector.id }).delete()
		else await db.orm.public.RoomConnector.where({ id: connector.id }).update({ usesLeft: remaining })
	}
}
