const AES_GCM_OVERHEAD = 12 + 16;
const AES_256_KEY_BYTES = 32;
const RSA_OUTPUT_BYTES = 4096 / 8;
const MAX_UTF8_BYTES_PER_CODE_POINT = 4;

export const CHAR_LIMITS = {
	name: 30,
	message: 3000,
} as const

export type TextKind = keyof typeof CHAR_LIMITS

const textMaxBytes = (kind: TextKind) =>
	CHAR_LIMITS[kind] * MAX_UTF8_BYTES_PER_CODE_POINT + AES_GCM_OVERHEAD

export const ENCRYPTED_LIMITS = {
	name: { min: AES_GCM_OVERHEAD, max: textMaxBytes('name') },
	message: { min: AES_GCM_OVERHEAD, max: textMaxBytes('message') },
	privateKey: { min: AES_GCM_OVERHEAD, max: 4096 },

	symmetricKey: {
		min: AES_GCM_OVERHEAD + AES_256_KEY_BYTES,
		max: AES_GCM_OVERHEAD + AES_256_KEY_BYTES
	},

	symmetricKeyRsa: { min: RSA_OUTPUT_BYTES, max: RSA_OUTPUT_BYTES },

	// Not encrypted: SPKI-encoded RSA-4096 public key
	publicKey: { min: 256, max: 1024 },

	// Base64url room connector secret
	connectorSecret: { min: AES_GCM_OVERHEAD, max: AES_GCM_OVERHEAD + 64 },

	// JSON file metadata (name, type, size)
	fileMeta: { min: AES_GCM_OVERHEAD, max: AES_GCM_OVERHEAD + 1024 }
} as const;

// Maximum size of an uploaded (encrypted) file. Cloudinary's free plan caps raw uploads at 10 MB
export const MAX_FILE_BYTES = 10 * 1024 * 1024 - AES_GCM_OVERHEAD;
export const MAX_ATTACHMENTS = 5;
export const MESSAGE_PAGE_SIZE = 50;
export const AVATAR_SIZE_PX = 256;

export type EncryptedKind = keyof typeof ENCRYPTED_LIMITS;


export const getByteLimits = (kind: EncryptedKind) => ENCRYPTED_LIMITS[kind]
export const getCharLimit = (kind: TextKind) => CHAR_LIMITS[kind];

export const trimToLimit = (kind: TextKind, text: string) => {
	const limit = CHAR_LIMITS[kind];
	if (text.length <= limit) return text;

	let count = 0;
	let end = 0;
	for (const ch of text) {
		if (count === limit) break;
		count++;
		end += ch.length;
	}
	return text.slice(0, end);
};
