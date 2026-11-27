import type { MaybePendingKey } from "#lib/types.ts";
import { bitsToHex, bytesToString, stringToBytes } from "#lib/utils.ts";

const encoder = new TextEncoder()

const RSA_IMPORT_PARAMS = { name: 'RSA-OAEP', hash: 'SHA-256' }

// Key Generation/Derivation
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

export const deriveMasterKey = async (baseKey: CryptoKey) => {
	const MASTER_SALT = encoder.encode('master');
	const masterKey = await crypto.subtle.deriveKey(
		{ name: 'PBKDF2', salt: MASTER_SALT, iterations: 250000, hash: 'SHA-256' },
		baseKey,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt']
	);
	return masterKey;
};

export const generateSymmetricKey = () =>
	crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])

export const generateAsymmetricKeyPair = () =>
	crypto.subtle.generateKey({
		name: 'RSA-OAEP',
		modulusLength: 4096,
		publicExponent: new Uint8Array([1, 0, 1]),
		hash: 'SHA-256'
	}, true, ['encrypt', 'decrypt'])


// Generic symmetrical encryption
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

// String encryption helpers
export const encryptString = async (key: CryptoKey, plaintext: string) => {
	const plaintextBytes = stringToBytes(plaintext)
	return encryptSymmetrical(key, plaintextBytes)
};

export const decryptString = async (key: CryptoKey, encryptedBytes: Uint8Array) => {
	const plaintextBytes = await decryptSymmetrical(key, encryptedBytes);
	return bytesToString(plaintextBytes);
};

export const patientEncrypt = async (key: MaybePendingKey, plaintext: string) =>
	encryptString(await key, plaintext)

export const patientDecrypt = async (key: MaybePendingKey, encryptedBytes: Uint8Array) =>
	decryptString(await key, encryptedBytes)

// Private key wrapping
export const encryptPrivateKey = async (wrappingKey: CryptoKey, privateKey: CryptoKey) => {
	const pkcs8 = await crypto.subtle.exportKey('pkcs8', privateKey)
	return encryptSymmetrical(wrappingKey, new Uint8Array(pkcs8))
}

export const decryptPrivateKey = async (wrappingKey: CryptoKey, combined: Uint8Array) => {
	const pkcs8 = await decryptSymmetrical(wrappingKey, combined)
	return crypto.subtle.importKey('pkcs8', pkcs8, RSA_IMPORT_PARAMS, false, ['decrypt'])
}

// Public Key import/export
export const exportPublicKey = async (publicKey: CryptoKey) =>
	new Uint8Array(await crypto.subtle.exportKey('spki', publicKey))

export const importPublicKey = async (spki: Uint8Array) =>
	crypto.subtle.importKey('spki', spki as BufferSource, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt'])

// Symmetric key wrapping
export const encryptSymmetricKeyAsymmetrical = async (publicKey: CryptoKey, symmetricKey: CryptoKey) => {
	const raw = await crypto.subtle.exportKey('raw', symmetricKey)
	return new Uint8Array(await crypto.subtle.encrypt('RSA-OAEP', publicKey, raw))
}

export const decryptSymmetricKeyAsymmetrical = async (privateKey: CryptoKey, combined: Uint8Array) => {
	const raw = await crypto.subtle.decrypt('RSA-OAEP', privateKey, combined as BufferSource)
	return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt'])
}

export const encryptSymmetricKeySymmetrical = async (wrappingKey: CryptoKey, keyToEncrypt: CryptoKey) => {
	const raw = await crypto.subtle.exportKey('raw', keyToEncrypt)
	return encryptSymmetrical(wrappingKey, new Uint8Array(raw))
}

export const decryptSymmetricKeySymmetrical = async (wrappingKey: CryptoKey, combined: Uint8Array) => {
	const raw = await decryptSymmetrical(wrappingKey, combined)
	return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}
