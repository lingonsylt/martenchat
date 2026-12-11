<script lang="ts">
	// Listens for live events from the server and refreshes whatever they affect. Also shows
	// notifications for new messages outside the open topic. Renders nothing
	import { decryptString } from '#lib/client/crypto.ts';
	import { clearKeys, rawGetRoomKey } from '#lib/client/keys.svelte.ts';
	import { desktopNotificationsEnabled, emitLiveEvent, type ClientLiveEvent } from '#lib/client/live.ts';
	import { refreshRoomBeforeOpening } from '#lib/client/refresh.ts';
	import { toast } from '#lib/client/toast.svelte.ts';
	import type { Memberships } from '#lib/types.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { getAccountData, getInvites, getMyJoinRequests, getUserConnectors } from '../../routes/api/account.remote';
	import { getTopicMessages } from '../../routes/api/messages.remote';
	import { getRoom } from '../../routes/api/rooms.remote';
	import { getMemberships } from '../../routes/(main)/remote';

	interface Props {
		memberships: Memberships;
	}
	const { memberships }: Props = $props();

	const refreshMemberships = async () => {
		await getMemberships().refresh();
		// The open room may be gone (deleted, or the user was removed)
		const roomId = page.params.roomId;
		if (roomId && !getMemberships().current?.some((m) => m.room?.id === roomId)) {
			await goto(resolve('/(main)'));
		}
	};

	const refreshOpenRoom = (roomId: string) => {
		if (page.params.roomId === roomId) getRoom(roomId).refresh();
	};

	const names = async (roomId: string, topicId: string) => {
		const room = memberships.find((m) => m.room?.id === roomId)?.room;
		const topic = room?.topics.find((t) => t.id === topicId);
		if (!room || !topic) return null;
		// Not waiting for the key: events are handled in order, and keys are missing while locked
		const key = rawGetRoomKey(roomId);
		if (!key) return null;
		return { room: await decryptString(key, room.nameEncrypted), topic: await decryptString(key, topic.nameEncrypted) };
	};

	const notifyMessage = async (roomId: string, topicId: string) => {
		const href = resolve('/(main)/room/[roomId]/[topicId]', { roomId, topicId });
		const decrypted = await names(roomId, topicId).catch(() => null);
		const where = decrypted ? `${decrypted.topic} · ${decrypted.room}` : 'another room';

		if (document.hidden && desktopNotificationsEnabled()) {
			const notification = new Notification(`New message in ${where}`, { tag: topicId });
			notification.onclick = () => {
				window.focus();
				goto(href);
				notification.close();
			};
		} else {
			toast(`New message in ${where}`, 'info', href);
		}
	};

	const handle = async (event: ClientLiveEvent) => {
		emitLiveEvent(event);
		switch (event.type) {
			case 'message': {
				const viewing = page.params.topicId === event.topicId;
				if (viewing) getTopicMessages({ topicId: event.topicId }).refresh();
				if (event.action === 'created') {
					// Updates the unread markers
					getMemberships().refresh();
					const mine = memberships.some((membership) => membership.id === event.authorMembershipId);
					if (!mine && (!viewing || document.hidden)) {
						await notifyMessage(event.roomId, event.topicId);
					}
				}
				break;
			}
			case 'topics': {
				getMemberships().refresh();
				if (page.params.roomId !== event.roomId) break;
				const room = getRoom(event.roomId);
				await room.refresh();
				// The open topic may have been deleted
				const topicId = page.params.topicId;
				if (topicId && room.current && !room.current.topics.some((topic) => topic.id === topicId)) {
					toast('This topic was deleted', 'info');
					await goto(resolve('/(main)/room/[roomId]', { roomId: event.roomId }));
				}
				break;
			}
			case 'room':
				refreshOpenRoom(event.roomId);
				break;
			case 'memberships':
				await refreshMemberships();
				break;
			case 'removed': {
				const name = await (async () => {
					const room = memberships.find((m) => m.room?.id === event.roomId)?.room;
					const key = rawGetRoomKey(event.roomId);
					return room && key ? decryptString(key, room.nameEncrypted) : 'a room';
				})().catch(() => 'a room');
				if (page.params.roomId === event.roomId) await goto(resolve('/(main)'));
				toast(
					event.reason === 'votes'
						? `You were removed from ${name} after members reported your messages`
						: `You were removed from ${name} by its owner`,
					'error'
				);
				await refreshMemberships();
				break;
			}
			case 'joinRequest':
				getMyJoinRequests().refresh();
				if (event.approved) {
					await refreshMemberships();
					await refreshRoomBeforeOpening(getRoom(event.roomId));
					toast('Your request to join a room was approved', 'success', resolve('/(main)/room/[roomId]', { roomId: event.roomId }));
				} else {
					toast('Your request to join a room was declined', 'error');
				}
				break;
			case 'invites': {
				const invites = getInvites();
				const before = invites.current?.length ?? 0;
				await invites.refresh();
				if ((invites.current?.length ?? 0) > before) {
					toast('You were invited to a room', 'info', `${resolve('/(main)/account')}#invites`);
				}
				break;
			}
			case 'account':
				getAccountData().refresh();
				getUserConnectors().refresh();
				break;
			case 'banned':
				toast('Your account was banned for breaking the rules of too many rooms', 'error');
				clearKeys();
				await goto(resolve('/auth'));
				break;
			case 'signedOut':
				clearKeys();
				await goto(resolve('/auth'));
				break;
		}
	};

	// Events may have been missed while disconnected
	const refreshAll = () => {
		getMemberships().refresh();
		getInvites().refresh();
		if (page.params.roomId) getRoom(page.params.roomId).refresh();
		if (page.params.topicId) getTopicMessages({ topicId: page.params.topicId }).refresh();
		emitLiveEvent({ type: 'reconnected' });
	};

	// The browser reconnects by itself after network errors, but gives up when the server
	// answers with an error (like 401 after the session ended)
	const RECONNECT_DELAY_MS = 5000;

	onMount(() => {
		let source: EventSource;
		let disconnected = false;
		let stopped = false;
		let retry: ReturnType<typeof setTimeout> | undefined;
		let queue = Promise.resolve();

		const connect = () => {
			source = new EventSource('/api/events');
			source.onopen = () => {
				if (disconnected) refreshAll();
				disconnected = false;
			};
			source.onerror = () => {
				disconnected = true;
				if (source.readyState !== EventSource.CLOSED || stopped) return;
				retry = setTimeout(async () => {
					try {
						await getAccountData().refresh();
					} catch {
						// Signed out
						clearKeys();
						await goto(resolve('/auth'));
						return;
					}
					if (!stopped) connect();
				}, RECONNECT_DELAY_MS);
			};
			source.onmessage = (message) => {
				const event = JSON.parse(message.data);
				// One at a time and in order, e.g. leaving a room the user was removed from before
				// refreshing it (which would fail)
				queue = queue.then(() => handle(event)).catch((error) => console.error('Live event failed', error));
			};
		};
		connect();

		return () => {
			stopped = true;
			clearTimeout(retry);
			source.close();
		};
	});
</script>
