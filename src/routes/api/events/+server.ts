import { error } from '@sveltejs/kit';
import { getSessionUser } from '#lib/server/sessions.ts';
import { getUserRoomIds, subscribe, type LiveEvent } from '#lib/server/events.ts';
import type { RequestHandler } from './$types';

// Bun closes connections that are idle for 10 seconds, so keep the stream busy
const HEARTBEAT_MS = 8000;
// How often (in heartbeats) to check that the session still exists
const SESSION_CHECK_EVERY = 4;

const encoder = new TextEncoder();

// Server-sent events with live updates for the signed in user. See lib/server/events.ts
export const GET: RequestHandler = async ({ locals, request }) => {
	const { userId, sessionToken } = locals;
	if (!userId || !sessionToken) error(401, 'Unauthorized');

	let roomIds = await getUserRoomIds(userId);
	let cleanup = () => {};

	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			let closed = false;
			const write = (chunk: string) => {
				if (closed) return;
				try {
					controller.enqueue(encoder.encode(chunk));
				} catch {
					cleanup();
				}
			};
			const send = (event: LiveEvent | { type: 'signedOut' }) => write(`data: ${JSON.stringify(event)}\n\n`);

			const isForMe = (event: LiveEvent) => {
				if ('userId' in event) return event.userId === userId;
				return roomIds.has(event.roomId);
			};

			const unsubscribe = subscribe((event) => {
				if (!isForMe(event)) return;
				if (event.type === 'memberships' || event.type === 'removed') {
					// Rooms were joined or left, so the set of rooms to listen to changed
					getUserRoomIds(userId)
						.then((ids) => (roomIds = ids))
						.finally(() => send(event));
				} else if (event.type === 'banned') {
					send(event);
					cleanup();
				} else {
					send(event);
				}
			});

			let beats = 0;
			const heartbeat = setInterval(async () => {
				write(': ping\n\n');
				if (++beats % SESSION_CHECK_EVERY !== 0) return;
				if ((await getSessionUser(sessionToken)) !== userId) {
					send({ type: 'signedOut' });
					cleanup();
				}
			}, HEARTBEAT_MS);

			cleanup = () => {
				if (closed) return;
				closed = true;
				unsubscribe();
				clearInterval(heartbeat);
				try {
					controller.close();
				} catch {
					// Already closed by the client
				}
			};
			request.signal.addEventListener('abort', () => cleanup());

			write('retry: 3000\n: connected\n\n');
		},
		cancel() {
			cleanup();
		}
	});

	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream',
			'cache-control': 'no-cache, no-transform',
			'x-accel-buffering': 'no'
		}
	});
};
