import type { Message, Messages } from '#lib/types.ts';
import { MESSAGE_PAGE_SIZE } from '#lib/limits.ts';
import { SvelteMap } from 'svelte/reactivity';
import { getLiveMessages, getTopicMessages } from '../../routes/api/messages.remote';
import { unindexMessage } from './search-index';

// Always from the server: query results stay cached while an effect that called the query lives,
// and a cached hunk may be outdated
const fetchHunk = async (topicId: string, offset = 0) => {
	const query = getTopicMessages({ topicId, offset });
	await query.refresh();
	return await query;
};

const timeOf = (message: Message) => message.createdAt.epochMilliseconds;

// Oldest first, ties in the order they were added
const sortByTime = (messages: Messages) => messages.sort((a, b) => timeOf(a) - timeOf(b));

interface TopicMessages {
	// The newest messages of the topic, oldest first, without gaps: so the number of stored
	// messages is the offset of the next older hunk
	messages: Messages;
	hasOlder: boolean;
}

// Messages of the topics the user opened. Hunks (getTopicMessages) load the newest messages and,
// when scrolling up, older ones; the live query (getLiveMessages) adds what others send meanwhile
class MessageStore {
	store = new SvelteMap<string, TopicMessages>();
	// Identifies the current listenFor loop, so loops for topics the user left stop
	listening: symbol | null = null;

	get(topicId: string): Messages {
		return this.store.get(topicId)?.messages ?? [];
	}

	hasOlder(topicId: string) {
		return this.store.get(topicId)?.hasOlder ?? true;
	}

	// Adds a hunk, newest first as getTopicMessages returns it. Its messages replace the stored
	// ones, and stored messages in the time range it covers but missing from it were deleted.
	// `newest` marks the newest hunk (offset 0), which also covers everything after it
	addHunk(topicId: string, incoming: Messages, { newest = false } = {}) {
		const existing = this.store.get(topicId);
		const ids = new Set(incoming.map((message) => message.id));
		// A short hunk reaches the first message of the topic
		const reachesStart = incoming.length < MESSAGE_PAGE_SIZE;
		const oldest = incoming.at(-1);
		const newestIncoming = incoming[0];

		// Too many new messages since the store was filled: there would be a gap, so start over
		const overlaps = existing?.messages.some((message) => ids.has(message.id)) ?? false;
		if (!existing || (newest && !overlaps && !reachesStart)) {
			this.store.set(topicId, { messages: incoming.toReversed(), hasOlder: !reachesStart });
			return;
		}

		const covers = (message: Message) => {
			const time = timeOf(message);
			if (!reachesStart && oldest && time <= timeOf(oldest)) return false;
			if (!newest && (!newestIncoming || time >= timeOf(newestIncoming))) return false;
			return true;
		};
		const kept = existing.messages.filter((message) => !ids.has(message.id) && !covers(message));
		for (const message of existing.messages) {
			if (!ids.has(message.id) && covers(message)) unindexMessage(message.id);
		}

		this.store.set(topicId, {
			messages: sortByTime([...kept, ...incoming.toReversed()]),
			hasOlder: newest ? existing.hasOlder && !reachesStart : !reachesStart
		});
	}

	// Adds a new message, or replaces an edited one
	addSingle(topicId: string, message: Message) {
		const existing = this.store.get(topicId);
		if (!existing) return;
		const messages = existing.messages.filter((m) => m.id !== message.id);
		messages.push(message);
		this.store.set(topicId, { ...existing, messages: sortByTime(messages) });
	}

	remove(topicId: string, messageId: string) {
		const existing = this.store.get(topicId);
		unindexMessage(messageId);
		if (!existing) return;
		const messages = existing.messages.filter((m) => m.id !== messageId);
		this.store.set(topicId, { ...existing, messages });
	}

	// Listens for messages others send, edit or delete, until listenFor is called for another topic.
	// Call it untracked: starting the live query reads its state, which would rerun an effect
	async listenFor(topicId: string) {
		const token = Symbol(topicId);
		this.listening = token;
		try {
			for await (const change of getLiveMessages({ topicId })) {
				if (this.listening !== token) break;
				if (change.type === 'saved') this.addSingle(topicId, change.message);
				else this.remove(topicId, change.messageId);
			}
		} catch (error) {
			// E.g. the user was removed from the room, which LiveUpdates handles
			console.error('Live messages stopped', error);
		}
	}

	stopListening() {
		this.listening = null;
	}

	// The newest hunk: when a topic is opened, and after the live query reconnected (messages
	// may have been missed in between)
	async loadNewest(topicId: string) {
		const hunk = await fetchHunk(topicId);
		this.addHunk(topicId, hunk, { newest: true });
	}

	// The next older hunk, when scrolling up
	async loadHunk(topicId: string) {
		const offset = this.get(topicId).length;
		const hunk = await fetchHunk(topicId, offset);
		this.addHunk(topicId, hunk);
	}
}

export const messageStore = new MessageStore();
