// Contract enforcement
//
// Messages are end-to-end encrypted, so the server cannot check that they follow the rules (the
// "contract"). Instead every client checks the messages it decrypts and reports violations. Each
// member can report another member once per room; when enough distinct members have reported
// someone, the server removes them from the room and bans them from rejoining. Users removed
// this way from too many rooms are banned from the platform.

export const VIOLATIONS = {
	// The content does not decrypt with the room key (garbage or a foreign key)
	undecryptable: 'Message could not be decrypted',
	// The decrypted text is longer than the character limit
	tooLong: 'Message is longer than allowed',
	// Attachment metadata does not decrypt or is not valid
	invalidAttachment: 'Attachment is invalid'
} as const;

export type Violation = keyof typeof VIOLATIONS;
export const VIOLATION_KINDS = Object.keys(VIOLATIONS) as Violation[];

// Removal needs at least this many reporters
export const MIN_REPORTERS = 2;
// ...and at least this share of the other members of the room
export const REPORTER_SHARE = 0.5;
// Removal from this many rooms by votes bans the user from the platform
export const PLATFORM_BAN_ROOM_COUNT = 3;

// Reports needed to remove a member from a room with the given number of members (including them)
export const requiredReporters = (memberCount: number) =>
	Math.max(MIN_REPORTERS, Math.ceil((memberCount - 1) * REPORTER_SHARE));
