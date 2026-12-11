import { AVATAR_SIZE_PX, MAX_FILE_BYTES } from '#lib/limits.ts';
import {
	decryptFileKey,
	decryptSymmetrical,
	encryptFile,
	encryptSymmetricKeySymmetrical,
	encryptString,
	decryptString
} from '#lib/client/crypto.ts';
import { getFileBase, requestUpload } from '../../routes/api/account.remote';

// Encrypted files live on the CDN. They are encrypted with a per-file key, which is stored
// (wrapped with the master key or a room key) next to the file id in the database.

export interface FileMeta {
	name: string;
	type: string;
	size: number;
}

export interface EncryptedFileRef {
	fileId: string;
	keyEncrypted: Uint8Array<ArrayBuffer>;
}

export const uploadEncryptedFile = async (bytes: Uint8Array) => {
	if (bytes.byteLength > MAX_FILE_BYTES) {
		throw new Error(`Files can be at most ${Math.floor(MAX_FILE_BYTES / 1024 / 1024)} MB`);
	}
	const { fileKey, encrypted } = await encryptFile(bytes);

	const ticket = await requestUpload();
	const body = new FormData();
	for (const [key, value] of Object.entries(ticket.fields)) body.set(key, value);
	body.set('file', new Blob([encrypted as BlobPart], { type: 'application/octet-stream' }), 'file.bin');

	const response = await fetch(ticket.uploadUrl, { method: 'POST', body });
	if (!response.ok) throw new Error(`Upload failed (${response.status})`);

	return { fileId: ticket.fileId, fileKey };
};

export const uploadWrappedFile = async (bytes: Uint8Array, wrappingKey: CryptoKey) => {
	const { fileId, fileKey } = await uploadEncryptedFile(bytes);
	return { fileId, fileKey, keyEncrypted: await encryptSymmetricKeySymmetrical(wrappingKey, fileKey) };
};

// Decrypted files are cached as object URLs for the lifetime of the page
const objectUrls = new Map<string, Promise<string>>();

export const loadFileUrl = (
	ref: EncryptedFileRef,
	wrappingKey: CryptoKey | Promise<CryptoKey>,
	type = 'application/octet-stream'
) => {
	let url = objectUrls.get(ref.fileId);
	if (!url) {
		url = (async () => {
			const base = await getFileBase();
			if (!base) throw new Error('File storage is not configured');

			const response = await fetch(base + ref.fileId);
			if (!response.ok) throw new Error(`Download failed (${response.status})`);
			const encrypted = new Uint8Array(await response.arrayBuffer());

			const fileKey = await decryptFileKey(await wrappingKey, ref.keyEncrypted);
			const bytes = await decryptSymmetrical(fileKey, encrypted);
			return URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
		})();
		url.catch(() => objectUrls.delete(ref.fileId));
		objectUrls.set(ref.fileId, url);
	}
	return url;
};

// Attachments: the metadata is encrypted with the file key, so it is only readable by room members
export const uploadAttachment = async (file: File, roomKey: CryptoKey) => {
	const bytes = new Uint8Array(await file.arrayBuffer());
	const { fileId, fileKey, keyEncrypted } = await uploadWrappedFile(bytes, roomKey);
	const meta: FileMeta = { name: file.name.slice(0, 200), type: file.type.slice(0, 100), size: file.size };
	const metaEncrypted = await encryptString(fileKey, JSON.stringify(meta));
	return { fileId, keyEncrypted, metaEncrypted };
};

export const decryptAttachmentMeta = async (
	roomKey: CryptoKey,
	attachment: { keyEncrypted: Uint8Array; metaEncrypted: Uint8Array }
): Promise<FileMeta> => {
	const fileKey = await decryptFileKey(roomKey, attachment.keyEncrypted);
	return JSON.parse(await decryptString(fileKey, attachment.metaEncrypted));
};

// Avatars are downscaled to a square WebP before encryption
export const resizeImage = async (file: File, size = AVATAR_SIZE_PX) => {
	if (!file.type.startsWith('image/')) throw new Error('Please choose an image');

	const bitmap = await createImageBitmap(file);
	const scale = Math.max(size / bitmap.width, size / bitmap.height);
	const width = bitmap.width * scale;
	const height = bitmap.height * scale;

	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('Could not process image');
	context.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height);
	bitmap.close();

	const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
	if (!blob) throw new Error('Could not process image');
	return new Uint8Array(await blob.arrayBuffer());
};

export const uploadAvatar = async (file: File, wrappingKey: CryptoKey): Promise<EncryptedFileRef> => {
	const bytes = await resizeImage(file);
	const { fileId, keyEncrypted } = await uploadWrappedFile(bytes, wrappingKey);
	return { fileId, keyEncrypted };
};

// Re-wraps an avatar's file key for another key (e.g. profile avatar -> room avatar).
// The file itself is shared, so nothing is uploaded
export const rewrapAvatar = async (avatar: EncryptedFileRef, fromKey: CryptoKey, toKey: CryptoKey) => {
	const fileKey = await decryptFileKey(fromKey, avatar.keyEncrypted);
	return { fileId: avatar.fileId, keyEncrypted: await encryptSymmetricKeySymmetrical(toKey, fileKey) };
};
