<script lang="ts">
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import type { Topics } from '#lib/types.ts';
	import { resolve } from '$app/paths';
	import Cryptext from './Cryptext.svelte';
	import CreateTopic from './modals/CreateTopic.svelte';

	interface Props {
		roomId: string;
		topics: Topics;
	}

	const { roomId, topics }: Props = $props();

	const key = $derived(getRoomKey(roomId));
</script>

{#if topics.length === 0}
	<p>No topics</p>
{/if}
<ul class="flex flex-1 flex-col">
	{#each topics as topic (topic.id)}
		<a href={resolve('/(main)/room/[roomId]/[topicId]', { roomId, topicId: topic.id })}
			><Cryptext encr={topic.nameEncrypted} {key} kind="name" /></a
		>
	{/each}
	<button onclick={() => openModal(CreateTopic, { roomId })}> Create topic </button>
</ul>
