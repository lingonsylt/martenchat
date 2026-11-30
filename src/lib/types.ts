import type { MaybePromise } from "bun";
import type { getMemberships } from "../routes/(main)/remote";
import type { getTopicMessages } from "../routes/api/messages.remote";
import type { getRoom } from "../routes/api/rooms.remote";

export type Messages = NonNullable<Awaited<ReturnType<typeof getTopicMessages>>>;
export type Message = Messages[number]

export type Memberships = NonNullable<Awaited<ReturnType<typeof getMemberships>>>;

export type Room = NonNullable<Awaited<ReturnType<typeof getRoom>>>
export type Topics = NonNullable<Awaited<ReturnType<typeof getRoom>>>['topics']

export type MaybeKey = CryptoKey | null
export type MaybePendingKey = MaybePromise<CryptoKey>
