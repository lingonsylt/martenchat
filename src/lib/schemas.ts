import * as v from 'valibot';
import { getByteLimits, type EncryptedKind } from './limits';

export const nonEmptyString = () => v.pipe(v.string(), v.nonEmpty());

export const uuidSchema = (message = 'Invalid UUID') =>
	v.pipe(v.string(), v.uuid(message), v.brand('UUID'));

export const sessionTokenSchema = () =>
	v.pipe(
		v.string(),
		v.length(64, 'Token must be 64 hex characters (32 bytes)'),
		v.hexadecimal('Token must be a hexadecimal string'),
		v.toLowerCase(),
		v.brand('SessionToken')
	);

export const encryptedSchema = (kind: EncryptedKind) => {
	const { min, max } = getByteLimits(kind);
	return v.pipe(
		v.instance(Uint8Array),
		v.minLength(min),
		v.maxLength(max),
		v.brand(`Encrypted (${kind}<=${max}B)`)
	);
};

// DER prefix of an RSA-4096 SubjectPublicKeyInfo:
// SEQUENCE(546) { SEQUENCE { OID rsaEncryption, NULL }, BIT STRING(527) { SEQUENCE(522) { INTEGER(513) 00 ...modulus
const SPKI_RSA_4096_PREFIX = new Uint8Array([
	0x30, 0x82, 0x02, 0x22, 0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01,
	0x01, 0x05, 0x00, 0x03, 0x82, 0x02, 0x0f, 0x00, 0x30, 0x82, 0x02, 0x0a, 0x02, 0x82, 0x02, 0x01,
	0x00
]);

// After the 512-byte modulus: INTEGER(3) 0x010001 (65537)
const SPKI_RSA_EXPONENT_SUFFIX = new Uint8Array([0x02, 0x03, 0x01, 0x00, 0x01]);

export const publicKeySchema = () =>
	v.pipe(
		v.instance(Uint8Array),
		v.length(550, 'RSA-4096 SPKI public key must be 550 bytes'),
		v.check(
			(key) => SPKI_RSA_4096_PREFIX.every((byte, i) => key[i] === byte),
			'Not an RSA-4096 SPKI public key'
		),
		v.check((key) => {
			const offset = key.length - SPKI_RSA_EXPONENT_SUFFIX.length;
			return SPKI_RSA_EXPONENT_SUFFIX.every((byte, i) => key[offset + i] === byte);
		}, 'Public exponent must be 65537')
	);
