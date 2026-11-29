<script lang="ts">
	import { messageStore } from '#lib/client/stores.svelte.ts';
	import type { MaybePendingKey } from '#lib/types.ts';
	import Message from './Message.svelte';

	interface Props {
		topicId: string;
		key: MaybePendingKey;
	}
	const { topicId, key }: Props = $props();
</script>

<ul class="flex-1 overflow-scroll">
	{#each messageStore.get(topicId) as message (message.id)}
		<Message {message} {key} />
	{/each}
</ul>
