import 'dotenv/config';
import { redis } from 'bun';
import { createHash, randomUUID } from 'node:crypto';
import { error } from '@sveltejs/kit';
import { db } from '../../prisma/db';

// Files are encrypted client-side and uploaded directly to Cloudinary as raw files, using
// upload parameters signed here. The server picks the file id, so it knows which ids it handed
// out and to whom, and only accepts those ids when a file is attached to something.

const UPLOAD_TTL_SEC = 60 * 60;
const FILE_ID_PATTERN = /^martenchat\/[0-9a-f-]{36}\.bin$/;

const env = process.env;

// Base URL that encrypted files are downloaded from, or null if the CDN is not configured
export const getFileBaseUrl = () =>
	env.CLOUDINARY_CLOUD_NAME ? `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/raw/upload/` : null;

const getConfig = () => {
	const cloudName = env.CLOUDINARY_CLOUD_NAME;
	const apiKey = env.CLOUDINARY_API_KEY;
	const apiSecret = env.CLOUDINARY_API_SECRET;
	if (!cloudName || !apiKey || !apiSecret) error(503, 'File uploads are not configured');
	return { cloudName, apiKey, apiSecret };
};

const sign = (params: Record<string, string | number>, apiSecret: string) => {
	const toSign = Object.keys(params)
		.sort()
		.map((key) => `${key}=${params[key]}`)
		.join('&');
	return createHash('sha1').update(toSign + apiSecret).digest('hex');
};

export const isFileId = (fileId: string) => FILE_ID_PATTERN.test(fileId);

export const createUploadTicket = async (userId: string) => {
	const { cloudName, apiKey, apiSecret } = getConfig();

	const fileId = `martenchat/${randomUUID()}.bin`;
	const timestamp = Math.floor(Date.now() / 1000);
	const signature = sign({ public_id: fileId, timestamp }, apiSecret);

	await redis.setex(`upload:${fileId}`, UPLOAD_TTL_SEC, userId);

	return {
		fileId,
		uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`,
		fields: { api_key: apiKey, timestamp: String(timestamp), public_id: fileId, signature }
	};
};

// Consumes an upload ticket. Returns false if the file id was not issued to this user
export const claimUpload = async (userId: string, fileId: string) => {
	if (!isFileId(fileId)) return false;
	const owner = await redis.get(`upload:${fileId}`);
	if (owner !== userId) return false;
	await redis.del(`upload:${fileId}`);
	return true;
};

export const destroyFile = async (fileId: string) => {
	const cloudName = env.CLOUDINARY_CLOUD_NAME;
	const apiKey = env.CLOUDINARY_API_KEY;
	const apiSecret = env.CLOUDINARY_API_SECRET;
	if (!cloudName || !apiKey || !apiSecret || !isFileId(fileId)) return;
	// Used by the end-to-end tests, which run against a fake CDN
	if (env.CDN_DELETE_DISABLED) return;

	const timestamp = Math.floor(Date.now() / 1000);
	const body = new FormData();
	body.set('public_id', fileId);
	body.set('timestamp', String(timestamp));
	body.set('api_key', apiKey);
	body.set('signature', sign({ public_id: fileId, timestamp }, apiSecret));

	try {
		const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/raw/destroy`, {
			method: 'POST',
			body
		});
		if (!response.ok) console.warn(`Failed to delete CDN file ${fileId}: ${response.status}`);
	} catch (e) {
		console.warn(`Failed to delete CDN file ${fileId}`, e);
	}
};

// Avatar files can be shared between a user and their memberships (when a profile is copied),
// so they are only deleted once nothing references them anymore
export const destroyAvatarsIfUnreferenced = async (fileIds: (string | null | undefined)[]) => {
	for (const fileId of new Set(fileIds)) {
		if (!fileId) continue;
		const user = await db.orm.public.User.select('id').where({ avatarFileId: fileId }).first();
		if (user) continue;
		const membership = await db.orm.public.Membership.select('id')
			.where({ avatarFileId: fileId })
			.first();
		if (membership) continue;
		const request = await db.orm.public.JoinRequest.select('id').where({ avatarFileId: fileId }).first();
		if (request) continue;
		await destroyFile(fileId);
	}
};

// Fire-and-forget deletion, so CDN errors or latency never fail the request
export const destroyLater = (task: () => Promise<unknown>) => {
	task().catch((e) => console.warn('CDN cleanup failed', e));
};
