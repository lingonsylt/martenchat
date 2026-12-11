import { VIOLATION_KINDS } from "#lib/contract.ts"
import { uuidSchema } from "#lib/schemas.ts"
import { tallyReports } from "#lib/server/moderation.ts"
import { getLocals } from "#lib/server/sessions.ts"
import { command } from "$app/server"
import { error } from "@sveltejs/kit"
import * as v from "valibot"
import { publish } from "#lib/server/events.ts"
import { db } from "../../prisma/db"

// Sent automatically by clients that find a message breaking the contract (see lib/contract.ts)
export const reportViolation = command(
	v.object({
		messageId: uuidSchema(),
		reason: v.picklist(VIOLATION_KINDS)
	}),
	async ({ messageId, reason }) => {
		const { userId } = getLocals()

		const message = await db.orm.public.Message.select('authorId', 'topicId').where({ id: messageId }).first()
		if (!message) error(404, 'Message not found')
		const topic = await db.orm.public.Topic.select('roomId').where({ id: message.topicId }).first()
		if (!topic) error(404, 'Message not found')

		const reporter = await db.orm.public.Membership.first({ roomId: topic.roomId, userId })
		if (!reporter) error(404, 'Message not found')

		// The author's account was deleted, or they already left
		if (!message.authorId) return { status: 'ignored' as const }
		const author = await db.orm.public.Membership.select('userId').where({ id: message.authorId }).first()
		if (!author) return { status: 'ignored' as const }
		if (author.userId === userId) error(400, 'You cannot report yourself')

		const existing = await db.orm.public.Report.first({ roomId: topic.roomId, reporterId: reporter.id, targetUserId: author.userId })
		if (existing) return { status: 'alreadyReported' as const }

		await db.orm.public.Report.create({
			roomId: topic.roomId,
			reporterId: reporter.id,
			targetUserId: author.userId,
			messageId,
			reason
		})

		const { removed } = await tallyReports(topic.roomId, author.userId)
		// Report counts are shown in the member list (a removal sends its own events)
		if (!removed) publish({ type: 'room', roomId: topic.roomId })
		return { status: removed ? 'removed' as const : 'reported' as const }
	}
)
