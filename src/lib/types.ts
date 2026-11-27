import type { getTopicMessages } from "../routes/api/messages.remote";

export type Messages = NonNullable<Awaited<ReturnType<typeof getTopicMessages>>>;
export type Message = Messages[number]
