import type { MaybePromise } from 'bun';
import type { getMemberships } from '../routes/(main)/remote';
import type { getTopicMessages } from '../routes/api/messages.remote';
import type { getRoom } from '../routes/api/rooms.remote';
import type { getRoomInvites } from '../routes/api/connect.remote';

export type Messages = NonNullable<Awaited<ReturnType<typeof getTopicMessages>>>;
export type Message = Messages[number];

export type Memberships = NonNullable<Awaited<ReturnType<typeof getMemberships>>>;
export type Membership = NonNullable<Awaited<ReturnType<typeof getMemberships>>>[number];

export type Room = NonNullable<Awaited<ReturnType<typeof getRoom>>>;
export type Topics = NonNullable<Awaited<ReturnType<typeof getRoom>>>['topics'];

export type MaybeKey = CryptoKey | null;
export type MaybePendingKey = MaybePromise<CryptoKey>;

export type RoomInvites = NonNullable<Awaited<ReturnType<typeof getRoomInvites>>>;
export type RoomInvite = RoomInvites[number];
