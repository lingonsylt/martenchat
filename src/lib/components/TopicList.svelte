<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { isTopicUnread } from '#lib/client/unread.svelte.ts';
	import type { Topics } from '#lib/types.ts';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Pencil, Plus, Trash2 } from '@lucide/svelte';
	import { decryptString, encryptString } from '#lib/client/crypto.ts';
	import Rename from './modals/Rename.svelte';
	import { getRoom } from '../../routes/api/rooms.remote';
	import { deleteTopic, renameTopic } from '../../routes/api/topics.remote';
	import Cryptext from './Cryptext.svelte';
	import CreateTopic from './modals/CreateTopic.svelte';

	interface Props {
		roomId: string;
		topics: Topics;
		isOwner: boolean;
	}

	const { roomId, topics, isOwner }: Props = $props();

	const key = $derived(getRoomKey(roomId));

	const rename = async (topic: Topics[number]) => {
		const roomKey = await key;
		const currentName = await decryptString(roomKey, topic.nameEncrypted).catch(() => '');
		const room = roomId;
		openModal(Rename, {
			title: 'Rename topic',
			label: 'Name',
			currentName,
			onSave: async (name: string) =>
				thenRefresh(renameTopic({ topicId: topic.id, nameEncrypted: await encryptString(roomKey, name) }), getRoom(room))
		});
	};

	const remove = async (topicId: string) => {
		if (!confirm('Delete this topic and all its messages?')) return;
		await attempt(async () => {
			await thenRefresh(deleteTopic(topicId), getRoom(roomId));
			if (page.params.topicId === topicId) await goto(resolve('/(main)/room/[roomId]', { roomId }));
		}, 'Topic deleted');
	};
</script>

<nav class="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2.5 py-4" aria-label="Topics">
	<h2 class="label font-normal">Topics</h2>
	{#if topics.length === 0}
		<p class="px-2.5 text-sm text-muted">No topics yet.</p>
	{/if}
	{#each topics as topic (topic.id)}
		{@const active = page.params.topicId === topic.id}
		<div class={['nav-link group py-0 pr-1', active && 'active']}>
			<a
				href={resolve('/(main)/room/[roomId]/[topicId]', { roomId, topicId: topic.id })}
				class="flex min-w-0 flex-1 items-center gap-2.5 py-2"
				aria-current={active ? 'page' : undefined}
			>
				<span class={active ? 'text-accent' : 'text-faint'} aria-hidden="true">#</span>
				<span class="truncate"><Cryptext encr={topic.nameEncrypted} {key} kind="name" /></span>
				{#if !active && isTopicUnread(topic)}
					<span class="ml-auto size-1.5 shrink-0 rounded-full bg-accent" title="Unread messages" data-testid="unread"></span>
				{/if}
			</a>
			{#if isOwner}
				<button
					class="btn-icon opacity-0 group-hover:opacity-100 focus:opacity-100"
					aria-label="Rename topic"
					onclick={() => rename(topic)}
				>
					<Pencil class="size-3.5" />
				</button>
				<button
					class="btn-icon opacity-0 group-hover:opacity-100 hover:text-danger focus:opacity-100"
					aria-label="Delete topic"
					onclick={() => remove(topic.id)}
				>
					<Trash2 class="size-3.5" />
				</button>
			{/if}
		</div>
	{/each}
	{#if isOwner}
		<button class="nav-link text-sm text-muted" onclick={() => openModal(CreateTopic, { roomId })}>
			<Plus class="size-4" /> Create topic
		</button>
	{/if}
</nav>
