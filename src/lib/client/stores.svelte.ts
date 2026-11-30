import type { Message, Messages, Room } from "#lib/types.ts"
import { SvelteMap } from "svelte/reactivity"

class Store {
	roomMap = new SvelteMap<string, Room>()
	memberNameMap = new SvelteMap<string, Uint8Array>

	addRoom(room: Room) {
		this.roomMap.set(room.id, room)
		for (const membership of room.memberships) {
			this.memberNameMap.set(membership.id, membership.nameEncrypted)
		}
	}

	getMemberName(id: string) {
		return this.memberNameMap.get(id)
	}
}

export const store = new Store()

class MessageStore {
	store = new SvelteMap<string, Messages>()

	add(topicId: string, incoming: Messages | Message) {
		if (!Array.isArray(incoming)) {
			incoming = [incoming]
		}
		if (incoming.length === 0) return
		incoming.reverse()

		const existing = this.store.get(topicId)
		if (!existing) {
			this.store.set(topicId, incoming)
			return
		}

		const firstOfIncoming = incoming[0]
		const lastOfIncoming = incoming[incoming.length - 1]
		const firstOfExisting = existing[0]
		const lastOfExisting = existing[existing.length - 1]

		if (lastOfExisting.createdAt.epochMilliseconds < firstOfIncoming.createdAt.epochMilliseconds) {
			const combined = [...existing, ...incoming]
			this.store.set(topicId, combined)
			return
		}
		if (lastOfIncoming.createdAt.epochMilliseconds < firstOfExisting.createdAt.epochMilliseconds) {
			const combined = [...incoming, ...existing]
			this.store.set(topicId, combined)
			return
		}

		throw new Error('New messages overlap with messageStore. This case has not been handled yet')
	}

	get(topicId: string) {
		return this.store.get(topicId) ?? []
	}
}

export const messageStore = new MessageStore()
