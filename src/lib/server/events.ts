import type { Message } from "#lib/types.ts"
import { EventEmitter, on } from "events"

export const emitter = new EventEmitter()
emitter.setMaxListeners(0)

type EventMap = {
	newMessage: Message

}
type EventType = keyof EventMap
type Payload<T extends EventType> = EventMap[T]
const eventString = (type: EventType, id: string) => `${type}:${id}`


export const emit = <T extends EventType>(type: EventType, id: string, payload: Payload<T>) =>
	emitter.emit(eventString(type, id), payload)

export async function* listen<T extends EventType>(
	type: T,
	id: string,
	signal?: AbortSignal
): AsyncGenerator<Payload<T>> {
	for await (const [payload] of on(emitter, eventString(type, id), { signal })) {
		yield payload as Payload<T>
	}
}
