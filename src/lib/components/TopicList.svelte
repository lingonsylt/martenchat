<script lang="ts">
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import type { Topics } from '#lib/types.ts';
	import { resolve } from '$app/paths';
	import Cryptext from './Cryptext.svelte';
	import CreateTopic from './modals/CreateTopic.svelte';
	import { page } from '$app/state';

	interface Props {
		roomId: string;
		topics: Topics;
	}

	const { roomId, topics }: Props = $props();

	const key = $derived(keys.getRoom(roomId));
</script>

{#if topics.length === 0}
	<p class="px-3 py-2 text-sm text-text-muted">No topics</p>
{/if}
<ul class="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
	{#each topics as topic (topic.id)}
		<a
			class={`nav-item ${page.params.topicId === topic.id ? 'nav-item-active' : ''}`}
			href={resolve('/(main)/room/[roomId]/[topicId]', { roomId, topicId: topic.id })}
			><Cryptext encr={topic.nameEncrypted} {key} kind="name" /></a
		>
	{/each}
</ul>
<div class="border-t border-border p-2">
	<button onclick={() => openModal(CreateTopic, { roomId })} class="btn btn-ghost w-full"
		>Create topic</button
	>
</div>
