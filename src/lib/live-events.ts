// Live events pushed from the server to clients. See lib/server/events.ts
export type LiveEvent =
	// A message was sent, edited or deleted. Sent to the room's members. Carries the author's
	// membership id, not their user id: user ids would link members across rooms
	| { type: 'message'; action: 'created' | 'edited' | 'deleted'; roomId: string; topicId: string; messageId: string; authorMembershipId: string }
	// A member is typing in a topic. Not stored anywhere
	| { type: 'typing'; roomId: string; topicId: string; membershipId: string }
	// Topics were created or deleted. Sent to the room's members
	| { type: 'topics'; roomId: string }
	// Room details changed: members joined, left or changed their profile. Sent to the room's members
	| { type: 'room'; roomId: string }
	// The user's room list changed: joined, left, removed, or a room was deleted
	| { type: 'memberships'; userId: string }
	// The user received or lost an invite
	| { type: 'invites'; userId: string }
	// The user's profile or connectors changed (e.g. from another session)
	| { type: 'account'; userId: string }
	// The user was removed from a room, by its owner or by contract violation votes
	| { type: 'removed'; userId: string; roomId: string; reason: 'owner' | 'votes' }
	// The owner answered the user's request to join a room
	| { type: 'joinRequest'; userId: string; roomId: string; approved: boolean }
	// The user was banned from the platform (see lib/contract.ts); their sessions are gone
	| { type: 'banned'; userId: string }
