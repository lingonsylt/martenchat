// Messages are end-to-end encrypted, so the server cannot search them. Instead, every message
// decrypted in this browser is remembered here (in memory only) and searched by the universal
// search (components/SearchPalette.svelte)

export interface IndexedMessage {
	id: string;
	roomId: string;
	topicId: string;
	text: string;
	createdAt: number;
}

const messages = new Map<string, IndexedMessage>();

export const indexMessage = (message: IndexedMessage) => {
	if (message.text) messages.set(message.id, message);
	else messages.delete(message.id);
};

export const unindexMessage = (id: string) => messages.delete(id);

export const searchMessages = (query: string, limit = 20) => {
	const needle = query.toLowerCase();
	const results: IndexedMessage[] = [];
	for (const message of messages.values()) {
		if (message.text.toLowerCase().includes(needle)) results.push(message);
	}
	return results.sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
};

export const clearSearchIndex = () => messages.clear();

export const indexedMessageCount = () => messages.size;
