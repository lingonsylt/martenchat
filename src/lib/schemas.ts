import * as v from 'valibot';
import { ENCRYPTED_LIMITS, , getByteLimits, , type EncryptedKind } from './limits';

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
