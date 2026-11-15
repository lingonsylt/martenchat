import * as v from 'valibot';

export const nonEmptyString = () => v.pipe(v.string(), v.nonEmpty())

export const uuid = (message = "Invalid UUID") =>
	v.pipe(v.string(), v.uuid(message), v.brand('UUID'));

export const sessionTokenSchema = () => v.pipe(
	v.string(),
	v.length(64, 'Token must be 64 hex characters (32 bytes)'),
	v.hexadecimal('Token must be a hexadecimal string'),
	v.toLowerCase(),
	v.brand('SessionToken')
);
