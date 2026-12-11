import { browser } from '$app/env';

// Unread markers. The server only knows when the last message of each topic was sent
// (Topic.lastMessageAt); when the user last looked at a topic is kept in this browser only.

const STORAGE_KEY = 'martenchat:seen';

const load = (): Record<string, number> => {
	if (!browser) return {};
	try {
		return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
	} catch {
		return {};
	}
};

// Topic id -> time (ms) of the newest message the user has seen
const seen: Record<string, number> = $state(load());

const toMs = (time: unknown) => (time ? new Date(String(time)).getTime() : 0);

export const markSeen = (topicId: string, lastMessageAt: unknown) => {
	const at = toMs(lastMessageAt);
	if (at <= (seen[topicId] ?? 0)) return;
	seen[topicId] = at;
	if (browser) localStorage.setItem(STORAGE_KEY, JSON.stringify(seen));
};

export const isTopicUnread = (topic: { id: string; lastMessageAt: unknown }) =>
	toMs(topic.lastMessageAt) > (seen[topic.id] ?? 0);

export const isRoomUnread = (room: { topics: { id: string; lastMessageAt: unknown }[] }) =>
	room.topics.some(isTopicUnread);
