import type { MaybePendingKey } from "#lib/types.ts";
import { base64ToBytes, bitsToHex, bytesToBase64, bytesToString, stringToBytes } from "#lib/utils.ts";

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

// Extractable, as room keys have to be re-wrapped to share them (connectors, invites)
export const decryptSymmetricKeySymmetrical = async (wrappingKey: CryptoKey, combined: Uint8Array) => {
	const raw = await decryptSymmetrical(wrappingKey, combined)
	return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt'])
}

// Key pair provisioning
export const createEncryptedKeyPair = async (masterKey: CryptoKey) => {
	const { publicKey, privateKey } = await generateAsymmetricKeyPair()
	return {
		publicKey: await exportPublicKey(publicKey),
		privateKeyEncrypted: await encryptPrivateKey(masterKey, privateKey)
	}
}

// Files: each file gets its own random key, which is then wrapped with the master key or a room key
export const encryptFile = async (bytes: Uint8Array) => {
	const fileKey = await generateSymmetricKey()
	const encrypted = await encryptSymmetrical(fileKey, bytes)
	return { fileKey, encrypted }
}

// Extractable, so the key can be re-wrapped (e.g. when copying a profile avatar to a room)
export const decryptFileKey = async (wrappingKey: CryptoKey, keyEncrypted: Uint8Array) => {
	const raw = await decryptSymmetrical(wrappingKey, keyEncrypted)
	return crypto.subtle.importKey('raw', raw as BufferSource, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt'])
}

// Room connectors: the shareable code is "<6-digit code>.<secret>". The 6 digits find the connector,
// the secret never reaches the server; it derives both the key that wraps the room key, and a
// verifier proving possession. 128 bits, older connectors used 256
const CONNECTOR_SECRET_BYTES = 16
const LEGACY_CONNECTOR_SECRET_BYTES = 32

const toBase64Url = (bytes: Uint8Array) =>
	bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const fromBase64Url = (text: string) => {
	const base64 = text.replace(/-/g, '+').replace(/_/g, '/')
	return base64ToBytes(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
}

const deriveConnectorSecrets = async (secret: Uint8Array) => {
	const baseKey = await crypto.subtle.importKey('raw', secret as BufferSource, 'HKDF', false, [
		'deriveKey',
		'deriveBits'
	])
	const params = (info: string) => ({
		name: 'HKDF',
		hash: 'SHA-256',
		salt: new Uint8Array(),
		info: encoder.encode(info)
	})
	const key = await crypto.subtle.deriveKey(
		params('martenchat room connector key'),
		baseKey,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt']
	)
	const verifier = bitsToHex(
		await crypto.subtle.deriveBits(params('martenchat room connector verifier'), baseKey, 256)
	)
	return { key, verifier }
}

export const createRoomConnectorSecrets = async (roomKey: CryptoKey) => {
	const secret = crypto.getRandomValues(new Uint8Array(CONNECTOR_SECRET_BYTES))
	const { key, verifier } = await deriveConnectorSecrets(secret)
	return {
		secret: toBase64Url(secret),
		verifier,
		roomKeyEncrypted: await encryptSymmetricKeySymmetrical(key, roomKey)
	}
}

export const formatRoomConnectorCode = (code: string, secret: string) => `${code}.${secret}`

const CONNECTOR_CODE_PATTERN = /^[0-9]{6}$/

// Accepts "123 456" and "123-456" too
export const normalizeConnectorCode = (text: string) => text.replace(/[\s-]/g, '')

export const isConnectorCode = (text: string) => CONNECTOR_CODE_PATTERN.test(normalizeConnectorCode(text))

export const parseRoomConnectorCode = async (text: string) => {
	const [rawCode, secret, ...rest] = text.trim().split('.')
	const code = normalizeConnectorCode(rawCode ?? '')
	if (!secret || rest.length > 0 || !CONNECTOR_CODE_PATTERN.test(code)) return null

	let secretBytes: Uint8Array
	try {
		secretBytes = fromBase64Url(secret)
	} catch {
		return null
	}
	if (secretBytes.length !== CONNECTOR_SECRET_BYTES && secretBytes.length !== LEGACY_CONNECTOR_SECRET_BYTES) {
		return null
	}

	const { key, verifier } = await deriveConnectorSecrets(secretBytes)
	return { code, verifier, key }
}
