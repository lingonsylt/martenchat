import { PLATFORM_BAN_ROOM_COUNT, requiredReporters } from "#lib/contract.ts"
import { db } from "../../prisma/db"
import { destroyAvatarsIfUnreferenced, destroyLater } from "./cdn"
import { publish } from "./events"
import { deleteAllUserSessions } from "./sessions"

// See lib/contract.ts. Counts the reports against a user in a room and removes them once there
// are enough. Room owners are never removed: rooms need an owner
export const tallyReports = async (roomId: string, targetUserId: string) => {
	const room = await db.orm.public.Room.select('ownerId').where({ id: roomId }).first()
	if (!room || room.ownerId === targetUserId) return { removed: false }

	const target = await db.orm.public.Membership.first({ roomId, userId: targetUserId })
	if (!target) return { removed: false }

	const reports = await db.orm.public.Report.select('id').where({ roomId, targetUserId }).all()
	const members = await db.orm.public.Membership.select('id').where({ roomId }).all()
	if (reports.length < requiredReporters(members.length)) return { removed: false }

	await db.orm.public.Membership.where({ id: target.id }).delete()
	await db.orm.public.Report.where({ roomId, targetUserId }).delete()
	await db.orm.public.RoomBan.create({ roomId, userId: targetUserId, nameEncrypted: target.nameEncrypted })
	await db.orm.public.RoomInvite.where({ roomId, userId: targetUserId }).delete()
	// 'removed' first, so the removed user leaves the room before anything refreshes it
	publish(
		{ type: 'removed', userId: targetUserId, roomId, reason: 'votes' },
		{ type: 'room', roomId }
	)
	destroyLater(() => destroyAvatarsIfUnreferenced([target.avatarFileId]))

	const bans = await db.orm.public.RoomBan.select('id').where({ userId: targetUserId }).all()
	if (bans.length >= PLATFORM_BAN_ROOM_COUNT) await banUser(targetUserId)

	return { removed: true }
}

// Banned users keep their data, but cannot sign in anymore
const banUser = async (userId: string) => {
	await db.orm.public.User.where({ id: userId }).update({ bannedAt: Temporal.Now.instant() })
	await deleteAllUserSessions(userId)
	publish({ type: 'banned', userId })
}
