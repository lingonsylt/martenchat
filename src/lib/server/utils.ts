import { db } from "../../prisma/db"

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
