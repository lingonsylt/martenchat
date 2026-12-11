import type { Membership, Memberships, Message, Messages, Room } from '#lib/types.ts';
import { SvelteMap } from 'svelte/reactivity';
import { getLiveMessages, getTopicMessages } from '../../routes/api/messages.remote';
import { decryptSymmetricKeySymmetrical } from './crypto';
import { keys } from './keys.svelte';

class Store {
	roomMap = new SvelteMap<string, Room>();
	memberNameMap = new SvelteMap<string, Uint8Array>();
	roomIdToMembership = new SvelteMap<string, Membership>();
	topicIdToMembership = new SvelteMap<string, Membership>();

	addRoom(room: Room) {
		this.roomMap.set(room.id, room);
		for (const membership of room.memberships) {
			this.memberNameMap.set(membership.id, membership.nameEncrypted);
		}
		const ownMembership = this.getOwnMembership(room.id);
		if (!ownMembership) throw new Error('Trying to add room without own membership');
		for (const topic of room.topics) {
			this.topicIdToMembership.set(topic.id, ownMembership);
		}
	}

	getMemberName(id: string) {
		return this.memberNameMap.get(id);
	}

	getOwnMembership(roomId: string) {
		return this.roomIdToMembership.get(roomId);
	}

	getTopicMembership(topicId: string) {
		return this.topicIdToMembership.get(topicId);
	}

	async addMemberships(memberships: Memberships) {
		const masterKey = await keys.awaitMaster();
		for (const membership of memberships) {
			if (!membership.room) throw new Error('Membership without room');
			this.roomIdToMembership.set(membership.room.id, membership);
			const roomKey = await decryptSymmetricKeySymmetrical(masterKey, membership.roomKeyEncrypted);
			keys.setRoom(membership.room.id, roomKey);
		}
	}
}

export const store = new Store();

class MessageStore {
	store = new SvelteMap<string, Messages>();
	listeningFor: string | null = null;

	addHunk(topicId: string, incoming: Messages) {
		console.log('adding hunk', incoming);
		if (incoming.length === 0) return;

		const existing = this.store.get(topicId);
		if (!existing) {
			console.log('new');
			this.store.set(topicId, incoming.toReversed());
			return;
		}

		let combined: Messages = [];

		let i = incoming.length - 1;
		let j = 0;
		while (i >= 0 && j < existing.length) {
			console.log('iterating', i, j);
			const inc = incoming[i];
			const ex = existing[j];
			console.log(inc.createdAt.epochMilliseconds - ex.createdAt.epochMilliseconds);
			if (inc.id === ex.id) {
				combined.push(inc);
				console.log('duplicate, adding new', inc.id);
				i--;
				j++;
			} else if (inc.createdAt.epochMilliseconds < ex.createdAt.epochMilliseconds) {
				console.log('incoming is older');
				combined.push(inc);
				i--;
			} else {
				console.log('existing is older');
				combined.push(ex);
				j++;
			}
		}
		if (i >= 0) {
			console.log('adding incoming rest', i);
			combined = [...combined, ...incoming.slice(0, i + 1)];
		} else if (j < existing.length) {
			console.log('adding incoming rest', existing.length - j);
			combined = [...combined, ...existing.slice(j, existing.length)];
		}
		console.log('setting');
		this.store.set(topicId, combined);

		// 		const firstOfIncoming = incoming[0]
		// 		const lastOfIncoming = incoming[incoming.length - 1]
		// 		const firstOfExisting = existing[0]
		// 		const lastOfExisting = existing[existing.length - 1]
		//
		// 		if (lastOfExisting.createdAt.epochMilliseconds < firstOfIncoming.createdAt.epochMilliseconds) {
		// 			const combined = [...existing, ...incoming]
		// 			this.store.set(topicId, combined)
		// 			return
		// 		}
		// 		if (lastOfIncoming.createdAt.epochMilliseconds < firstOfExisting.createdAt.epochMilliseconds) {
		// 			const combined = [...incoming, ...existing]
		// 			this.store.set(topicId, combined)
		// 			return
		// 		}

		throw new Error('New messages overlap with messageStore. This case has not been handled yet');
	}

	addSingle(topicId: string, message: Message) {
		let messages = this.get(topicId);
		for (let i = messages.length - 1; i >= 0; i--) {
			const current = messages[i];
			if (message.id === current.id) {
				messages[i] = message;
				break;
			}
			if (message.createdAt.epochMilliseconds > current.createdAt.epochMilliseconds) {
				const before = i > 0 ? messages.slice(0, i + 1) : [];
				const after = i < messages.length - 1 ? messages.slice(i + 1, messages.length) : [];
				messages = [...before, message, ...after];
				break;
			}
		}
		this.store.set(topicId, messages);
	}

	get(topicId: string) {
		return this.store.get(topicId) ?? [];
	}

	async listenFor(topicId: string) {
		console.log('listening for', topicId);
		this.listeningFor = topicId;
		for await (const message of getLiveMessages({ topicId })) {
			if (this.listeningFor !== topicId) break;
			this.addSingle(topicId, message);
		}
	}

	async loadHunk(topicId: string) {
		const existing = this.get(topicId);
		const hunk = await getTopicMessages({ topicId, offset: existing.length });
		this.addHunk(topicId, hunk);
	}
	// async setCurrentTopic(topicId: string) {
	// 	this.listeningFor = topicId
	// 	for await (const message of getLiveMessages({ topicId })) {
	// 		if (this.listeningFor !== topicId) break
	// 		this.addSingle(topicId, message)
	// 	}
	// }
}

export const messageStore = new MessageStore();
