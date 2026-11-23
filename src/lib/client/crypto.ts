import { base64ToBytes, bitsToHex, bytesToBase64, bytesToString, stringToBytes } from "#lib/utils.ts";

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export const passphraseToKey = async (passphrase: string) =>
	crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, [
		'deriveBits',
		'deriveKey'
	]);

export const deriveAuthKey = async (baseKey: CryptoKey) => {
	const AUTH_SALT = encoder.encode('auth');
	const authKeyBits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', salt: AUTH_SALT, iterations: 250000, hash: 'SHA-256' },
		baseKey,
		256
	);
	return bitsToHex(authKeyBits);
};

export const deriveEncryptionKey = async (baseKey: CryptoKey) => {
	const ENCRYPTION_SALT = encoder.encode('encryption');
	const encryptionKey = await crypto.subtle.deriveKey(
		{ name: 'PBKDF2', salt: ENCRYPTION_SALT, iterations: 250000, hash: 'SHA-256' },
		baseKey,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt']
	);
	return encryptionKey;
};

export const encryptSymmetrical = async (key: CryptoKey, plaintextBytes: Uint8Array) => {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const ciphertext = await crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv },
		key,
		plaintextBytes as BufferSource
	);

	const combined = new Uint8Array(iv.length + ciphertext.byteLength);
	combined.set(iv, 0);
	combined.set(new Uint8Array(ciphertext), iv.length);
	return combined;
};

export const decryptSymmetrical = async (key: CryptoKey, combined: Uint8Array) => {
	const iv = combined.slice(0, 12);
	const ciphertext = combined.slice(12);
	const plaintextArrayBuffer = await crypto.subtle.decrypt(
		{ name: 'AES-GCM', iv },
		key,
		ciphertext
	);
	return new Uint8Array(plaintextArrayBuffer);
};

export const encryptString = async (key: CryptoKey, plaintext: string) => {
	const plaintextBytes = stringToBytes(plaintext)
	const encryptedBytes = await encryptSymmetrical(key, plaintextBytes);
	return bytesToBase64(encryptedBytes)
};

export const decryptString = async (key: CryptoKey, encryptedBase64: string) => {
	const encryptedBytes = base64ToBytes(encryptedBase64)
	const plaintextBytes = await decryptSymmetrical(key, encryptedBytes);
	return bytesToString(plaintextBytes);
};
