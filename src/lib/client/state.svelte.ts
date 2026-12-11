import type { EncryptedFileRef } from '#lib/client/files.ts';

// Profiles of the members of the open room, keyed by membership id, used to show message authors
export interface MemberProfile {
	nameEncrypted: Uint8Array;
	avatar: EncryptedFileRef | null;
	isOwner: boolean;
}

const members: Record<string, MemberProfile> = $state({});

export const setMember = (id: string, profile: MemberProfile) => (members[id] = profile);

export const getMember = (id: string): MemberProfile | undefined => members[id];
