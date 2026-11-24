import * as v from 'valibot';

export const nonEmptyString = () => v.pipe(v.string(), v.nonEmpty())

export const uuidSchema = (message = "Invalid UUID") =>
	v.pipe(v.string(), v.uuid(message), v.brand('UUID'));

export const sessionTokenSchema = () => v.pipe(
	v.string(),
	v.length(64, 'Token must be 64 hex characters (32 bytes)'),
	v.hexadecimal('Token must be a hexadecimal string'),
	v.toLowerCase(),
	v.brand('SessionToken')
);

const AES_GCM_OVERHEAD = 12 + 16; // IV + GCM tag
const AES_256_KEY_BYTES = 32;
const RSA_OUTPUT_BYTES = 4096 / 8; // must match modulusLength in your keygen

export const ENCRYPTED_LIMITS = {
	// AES-GCM encrypted, variable length
	name: { min: AES_GCM_OVERHEAD, max: 512 },
	message: { min: AES_GCM_OVERHEAD, max: 16_384 },
	privateKey: { min: AES_GCM_OVERHEAD, max: 4096 }, // RSA-4096 pkcs8 is ~2.4 KB

	// AES key encrypted with AES-GCM: always exactly 60 bytes
	symmetricKey: {
		min: AES_GCM_OVERHEAD + AES_256_KEY_BYTES,
		max: AES_GCM_OVERHEAD + AES_256_KEY_BYTES
	},

	// AES key encrypted with RSA-OAEP: always exactly the modulus size
	symmetricKeyRsa: { min: RSA_OUTPUT_BYTES, max: RSA_OUTPUT_BYTES }
} as const;

export type EncryptedKind = keyof typeof ENCRYPTED_LIMITS;

export const encryptedSchema = (kind: EncryptedKind) => {
	const { min, max } = ENCRYPTED_LIMITS[kind];
	return v.pipe(v.instance(Uint8Array), v.minLength(min), v.maxLength(max),
		v.brand(`Encrypted (${kind}<=${max}B)`));
};
