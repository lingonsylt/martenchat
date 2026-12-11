import type { LiveEvent } from "#lib/live-events.ts"
import { db } from "../../prisma/db"

// Live events, pushed to clients over server-sent events (see routes/api/events). Events only
// carry ids: clients refetch whatever changed through the regular (access checked) queries.
//
// The bus is in-process, which is enough for a single server instance. Running several
// instances would need a shared transport, like Redis pub/sub, behind publish/subscribe
export type { LiveEvent }

type Listener = (event: LiveEvent) => void

const listeners = new Set<Listener>()

export const publish = (...events: LiveEvent[]) => {
	for (const event of events) {
		for (const listener of listeners) {
			try {
				listener(event)
			} catch (e) {
				console.error('Live event listener failed', e)
			}
		}
	}
}

export const subscribe = (listener: Listener) => {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

// Room-wide events for a room, before it is deleted (afterwards its members are unknown)
export const roomMemberEvents = async (roomId: string): Promise<LiveEvent[]> => {
	const members = await db.orm.public.Membership.select('userId').where({ roomId }).all()
	return members.map(({ userId }) => ({ type: 'memberships', userId }))
}

export const getUserRoomIds = async (userId: string) => {
	const memberships = await db.orm.public.Membership.select('roomId').where({ userId }).all()
	return new Set(memberships.map((m) => m.roomId))
}
