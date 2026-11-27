import type { getMemberships } from "../routes/(main)/remote";
import type { getTopicMessages } from "../routes/api/messages.remote";

export type Messages = NonNullable<Awaited<ReturnType<typeof getTopicMessages>>>;
export type Message = Messages[number]

export type Memberships = NonNullable<Awaited<ReturnType<typeof getMemberships>>>;
