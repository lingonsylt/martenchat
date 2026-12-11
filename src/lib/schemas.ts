import * as v from 'valibot';
import { getByteLimits, type EncryptedKind } from './limits';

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

export const encryptedSchema = (kind: EncryptedKind) => {
	const { min, max } = getByteLimits(kind);
	return v.pipe(v.instance(Uint8Array), v.minLength(min), v.maxLength(max),
		v.brand(`Encrypted (${kind}<=${max}B)`));
};

export const bytesSchema = (kind: EncryptedKind) => encryptedSchema(kind)

export const fileIdSchema = () => v.pipe(v.string(), v.regex(/^martenchat\/[0-9a-f-]{36}\.bin$/, 'Invalid file id'))

export const avatarSchema = () => v.object({
	fileId: fileIdSchema(),
	keyEncrypted: encryptedSchema('symmetricKey')
})

// undefined = keep current avatar, null = remove avatar
export const optionalAvatarSchema = () => v.optional(v.nullable(avatarSchema()))

// null = unlimited uses
export const usesLeftSchema = () => v.nullable(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(1000)))

// Hex-encoded 256-bit verifier
export const verifierSchema = () => v.pipe(v.string(), v.length(64), v.hexadecimal())

// 6-digit connector code, spaces and dashes are ignored
export const connectorCodeSchema = () =>
	v.pipe(
		v.string(),
		v.transform((code) => code.replace(/[\s-]/g, '')),
		v.regex(/^[0-9]{6}$/, 'Connector codes have 6 digits')
	)
