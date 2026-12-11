import { createEncryptedKeyPair, decryptString, encryptString } from '#lib/client/crypto.ts';
import { rewrapAvatar, uploadAvatar, type EncryptedFileRef } from '#lib/client/files.ts';
import { trimToLimit } from '#lib/limits.ts';
import { getMasterKey } from '#lib/client/keys.svelte.ts';
import { setKeyPair } from '../../routes/api/account.remote';

// What avatar a membership should get: a copy of the profile avatar, a new image, or none
// 'keep' leaves an existing avatar unchanged (when editing)
export type AvatarChoice =
	| { kind: 'profile' }
	| { kind: 'none' }
	| { kind: 'keep' }
	| { kind: 'file'; file: File };

export interface Account {
	nameEncrypted: Uint8Array;
	avatarFileId: string | null;
	avatarKeyEncrypted: Uint8Array | null;
	publicKey: Uint8Array | null;
}

export const getAccountAvatar = (account: Account): EncryptedFileRef | null =>
	account.avatarFileId && account.avatarKeyEncrypted
		? { fileId: account.avatarFileId, keyEncrypted: account.avatarKeyEncrypted as Uint8Array<ArrayBuffer> }
		: null;

export const decryptProfileName = (account: Account, masterKey: CryptoKey) =>
	decryptString(masterKey, account.nameEncrypted);

// Defaults for a new membership profile: a copy of the user's profile
export const loadProfileDefaults = async (account: Account) => {
	const name = await getMasterKey()
		.then((key) => decryptProfileName(account, key))
		.catch(() => '');
	const avatar: AvatarChoice = getAccountAvatar(account) ? { kind: 'profile' } : { kind: 'none' };
	return { name, avatar };
};

// Encrypts a membership profile with the room key. By default the user's profile is copied
export const buildMembershipProfile = async (options: {
	name: string;
	avatar: AvatarChoice;
	account: Account;
	masterKey: CryptoKey;
	roomKey: CryptoKey;
}) => {
	const { account, masterKey, roomKey } = options;
	const name = trimToLimit('name', options.name.trim());
	if (!name) throw new Error('Please enter a name');

	const nameEncrypted = await encryptString(roomKey, name);

	// undefined = keep the current avatar, null = no avatar
	let avatar: EncryptedFileRef | null | undefined = null;
	if (options.avatar.kind === 'keep') {
		avatar = undefined;
	} else if (options.avatar.kind === 'file') {
		avatar = await uploadAvatar(options.avatar.file, roomKey);
	} else if (options.avatar.kind === 'profile') {
		const profileAvatar = getAccountAvatar(account);
		if (profileAvatar) avatar = await rewrapAvatar(profileAvatar, masterKey, roomKey);
	}

	return { nameEncrypted, avatar };
};

// Users need an RSA key pair to receive invites. Accounts created before invites existed
// don't have one, so it is generated the first time the master key is available
let keyPairPromise: Promise<void> | null = null;

export const ensureKeyPair = (account: Account, masterKey: CryptoKey) => {
	if (account.publicKey) return Promise.resolve();
	keyPairPromise ??= (async () => {
		const keyPair = await createEncryptedKeyPair(masterKey);
		await setKeyPair(keyPair);
	})().finally(() => {
		keyPairPromise = null;
	});
	return keyPairPromise;
};
