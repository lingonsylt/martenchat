import { CHAR_LIMITS, MAX_FILE_BYTES } from '#lib/limits.ts';
import type { Violation } from '#lib/contract.ts';
import type { Message } from '#lib/types.ts';
import { decryptString } from './crypto';
import { decryptAttachmentMeta } from './files';
import { reportViolation } from '../../routes/api/moderation.remote';

// Client side of contract enforcement (see lib/contract.ts): checks decrypted messages and
// reports the ones that break the rules

export interface CheckedMessage {
	// null when the content could not be decrypted
	text: string | null;
	violation: Violation | null;
}

// A key only counts as trusted once it decrypted something (the room name, or another message).
// Otherwise a wrong local key, which makes everything undecryptable, would cause reports
// against every member of the room
const trustedKeys = new WeakSet<CryptoKey>();
const waitingForTrust = new WeakMap<CryptoKey, (() => void)[]>();

const trust = (key: CryptoKey) => {
	if (trustedKeys.has(key)) return;
	trustedKeys.add(key);
	for (const send of waitingForTrust.get(key) ?? []) send();
	waitingForTrust.delete(key);
};

// Messages reported from this page load. The server also accepts only one report per member
const reported = new Set<string>();

const report = (key: CryptoKey, messageId: string, reason: Violation) => {
	if (reported.has(messageId)) return;
	reported.add(messageId);

	const send = () => {
		reportViolation({ messageId, reason }).catch((error) => console.warn('Reporting a contract violation failed', error));
	};
	if (trustedKeys.has(key)) send();
	else waitingForTrust.set(key, [...(waitingForTrust.get(key) ?? []), send]);
};

const isValidFileMeta = (meta: unknown) => {
	if (typeof meta !== 'object' || meta === null) return false;
	const { name, type, size } = meta as Record<string, unknown>;
	return (
		typeof name === 'string' &&
		name.length <= 200 &&
		typeof type === 'string' &&
		type.length <= 100 &&
		typeof size === 'number' &&
		Number.isSafeInteger(size) &&
		size >= 0 &&
		size <= MAX_FILE_BYTES
	);
};

const findViolation = async (key: CryptoKey, message: Message, text: string | null): Promise<Violation | null> => {
	if (text === null) return 'undecryptable';
	if ([...text].length > CHAR_LIMITS.message) return 'tooLong';

	for (const attachment of message.attachments) {
		try {
			const meta = await decryptAttachmentMeta(key, attachment);
			if (!isValidFileMeta(meta)) return 'invalidAttachment';
		} catch {
			return 'invalidAttachment';
		}
	}
	return null;
};

// Decrypts and checks a message. Violations by other members are reported automatically
export const checkMessage = async (key: CryptoKey, message: Message, mine: boolean): Promise<CheckedMessage> => {
	let text: string | null = null;
	try {
		text = await decryptString(key, message.contentEncrypted);
		trust(key);
	} catch {
		// Reported below
	}

	const violation = await findViolation(key, message, text);
	if (violation && !mine && message.authorId) report(key, message.id, violation);
	return { text, violation };
};


// The room name was encrypted by the owner, so it decrypting proves the key is the room's key
export const verifyRoomKey = async (key: CryptoKey, roomNameEncrypted: Uint8Array) => {
	try {
		await decryptString(key, roomNameEncrypted);
		trust(key);
	} catch {
		// Not trusted: no reports are sent with this key
	}
};
