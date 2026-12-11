<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.js';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import Message from '#lib/components/Message.svelte';
	import MessageInput from '#lib/components/MessageInput.svelte';
	import TypingIndicator from '#lib/components/TypingIndicator.svelte';
	import Cryptext from '#lib/components/Cryptext.svelte';
	import type { Message as MessageData, Messages } from '#lib/types.ts';
	import { ChevronLeft, MessageSquare, Users } from '@lucide/svelte';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import Members from '#lib/components/modals/Members.svelte';
	import { resolve } from '$app/paths';
	import type { UUID } from 'crypto';
	import { onMount, tick } from 'svelte';
	import type { PageProps } from './$types';
	import { deleteMessage, editMessage, getTopicMessages } from '../../../../api/messages.remote';
	import { encryptString } from '#lib/client/crypto.ts';
	import { onLiveEvent } from '#lib/client/live.ts';
	import { verifyRoomKey } from '#lib/client/contract.ts';
	import { unindexMessage } from '#lib/client/search-index.ts';
	import { markSeen } from '#lib/client/unread.svelte.ts';
	import { page } from '$app/state';
	import { MESSAGE_PAGE_SIZE } from '#lib/limits.ts';
	import { getRoom } from '../../../../api/rooms.remote';

	const { params }: PageProps = $props();

	const room = $derived(await getRoom(params.roomId));
	const topic = $derived(room.topics.find((t) => t.id === params.topicId));
	const latest = $derived(await getTopicMessages({ topicId: params.topicId }));
	const key = $derived(getRoomKey(params.roomId));

	// Older pages, loaded on demand (newest first, like the query results)
	let older = $state<Messages>([]);
	let hasMoreOlder = $state(true);
	let loadingOlder = $state(false);

	// Oldest first for display, without duplicates between pages
	const messages = $derived.by(() => {
		const ids = new Set(latest.map((m) => m.id));
		return [...latest, ...older.filter((m) => !ids.has(m.id))].reverse();
	});

	// Messages are encrypted, so there is nothing to render on the server. Rendering the list only
	// in the browser also avoids a hydration issue where the keyed list went blank after an update
	let mounted = $state(false);
	onMount(() => (mounted = true));

	let list = $state<HTMLElement>();
	let replyingTo = $state<MessageData | null>(null);

	const byId = $derived(new Map(messages.map((m) => [m.id, m])));

	// Consecutive messages by the same author within a few minutes are grouped under one header
	const GROUP_WINDOW_MS = 5 * 60 * 1000;
	const timeOf = (message: MessageData) => new Date(String(message.createdAt));
	const dayOf = (message: MessageData) => timeOf(message).toDateString();
	const isCompact = (index: number) => {
		const message = messages[index];
		const previous = messages[index - 1];
		if (!previous || message.replyToId || !message.authorId) return false;
		return (
			previous.authorId === message.authorId &&
			dayOf(previous) === dayOf(message) &&
			timeOf(message).getTime() - timeOf(previous).getTime() < GROUP_WINDOW_MS
		);
	};
	const dayLabel = (message: MessageData) => {
		const day = timeOf(message);
		const today = new Date();
		const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
		if (day.toDateString() === today.toDateString()) return 'Today';
		if (day.toDateString() === yesterday.toDateString()) return 'Yesterday';
		return day.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
	};
	let stickToBottom = true;

	$effect(() => {
		// Reset pagination when switching topics
		void params.topicId;
		older = [];
		hasMoreOlder = true;
		replyingTo = null;
		stickToBottom = true;
	});

	// Keep the newest message in view, unless the user scrolled up
	$effect(() => {
		void messages.length;
		if (stickToBottom && list) tick().then(() => list?.scrollTo({ top: list.scrollHeight }));
	});

	// Lets the contract checks of the messages below report violations (see verifyRoomKey)
	$effect(() => {
		const nameEncrypted = room.nameEncrypted;
		Promise.resolve(key).then((roomKey) => verifyRoomKey(roomKey, nameEncrypted));
	});

	// Everything up to the newest message has been seen (see unread markers)
	$effect(() => {
		const newest = latest[0];
		if (newest) markSeen(params.topicId, newest.createdAt);
		// lastMessageAt stays put when the newest message is deleted, so mark it too
		if (topic) markSeen(params.topicId, topic.lastMessageAt);
	});

	// New and edited messages arrive through the refreshed query (see LiveUpdates), but deleted
	// messages may also be on older pages
	$effect(() => {
		const topicId = params.topicId;
		return onLiveEvent((event) => {
			if (event.type === 'message' && event.topicId === topicId && event.action === 'deleted') {
				older = older.filter((m) => m.id !== event.messageId);
				unindexMessage(event.messageId);
			}
		});
	});

	// Search results link to a message: scroll to it once it is rendered
	$effect(() => {
		const hash = page.url.hash;
		if (!mounted || !hash.startsWith('#message-')) return;
		void messages.length;
		tick().then(() => {
			const target = document.getElementById(hash.slice(1));
			if (target) {
				stickToBottom = false;
				target.scrollIntoView({ block: 'center' });
			}
		});
	});

	const onScroll = () => {
		if (!list) return;
		stickToBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
	};

	const loadOlder = async () => {
		loadingOlder = true;
		const offset = latest.length + older.length;
		const page = await attempt(() => getTopicMessages({ topicId: params.topicId, offset }));
		if (page) {
			older = [...older, ...page];
			hasMoreOlder = page.length === MESSAGE_PAGE_SIZE;
		}
		loadingOlder = false;
	};

	const removeMessage = async (id: string) => {
		await thenRefresh(deleteMessage(id), getTopicMessages({ topicId: params.topicId }));
		older = older.filter((m) => m.id !== id);
		unindexMessage(id);
	};

	const changeMessage = async (id: string, text: string) => {
		const contentEncrypted = await encryptString(await key, text);
		await thenRefresh(editMessage({ messageId: id, contentEncrypted }), getTopicMessages({ topicId: params.topicId }));
		const index = older.findIndex((m) => m.id === id);
		if (index !== -1) older[index] = { ...older[index], contentEncrypted, edited: true };
	};
</script>

<div class="flex min-w-0 flex-1 flex-col">
	<header class="flex items-center gap-2 border-b border-line px-4 py-3">
		<a
			href={resolve('/(main)/room/[roomId]', { roomId: params.roomId })}
			class="btn-icon -ml-2 md:hidden"
			aria-label="Back to topics"
		>
			<ChevronLeft class="size-5" />
		</a>
		<MessageSquare class="size-4 text-accent" />
		<h2 class="truncate font-semibold" data-testid="topic-name">
			{#if topic}<Cryptext encr={topic.nameEncrypted} {key} kind="name" />{/if}
		</h2>
		<button
			class="btn-icon ml-auto lg:hidden"
			aria-label="Show members"
			title="Members"
			onclick={() => openModal(Members, { roomId: params.roomId })}
		>
			<Users class="size-4" />
		</button>
	</header>

	<div class="min-h-0 flex-1 overflow-y-auto py-2" bind:this={list} onscroll={onScroll} data-testid="message-list">
		{#if latest.length >= MESSAGE_PAGE_SIZE && hasMoreOlder}
			<div class="flex justify-center py-2">
				<button class="btn text-xs" onclick={loadOlder} disabled={loadingOlder}>Load older messages</button>
			</div>
		{/if}
		{#if messages.length === 0}
			<p class="px-4 py-8 text-center text-sm text-muted">No messages yet. Say hi!</p>
		{/if}
		{#if mounted}
			{#each messages as message, index (message.id)}
				{#if index === 0 || dayOf(messages[index - 1]) !== dayOf(message)}
					<div class="flex items-center gap-3 px-4 py-2 text-xs text-muted" role="separator">
						<span class="h-px flex-1 bg-line"></span>{dayLabel(message)}<span class="h-px flex-1 bg-line"></span>
					</div>
				{/if}
				<Message
					compact={isCompact(index)}
					{message}
					{key}
					roomId={params.roomId}
					topicId={params.topicId}
					mine={message.authorId === room.myMembershipId}
					replyTo={message.replyToId ? (byId.get(message.replyToId) ?? null) : undefined}
					onReply={(m) => (replyingTo = m)}
					onDelete={removeMessage}
					onEdit={changeMessage}
				/>
			{/each}
		{/if}
	</div>

	<TypingIndicator topicId={params.topicId} myMembershipId={room.myMembershipId} {key} />
	<MessageInput topicId={params.topicId as UUID} {key} replyTo={replyingTo} onCancelReply={() => (replyingTo = null)} />
</div>
