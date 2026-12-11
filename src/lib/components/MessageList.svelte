<script lang="ts">
	import { messageStore } from '#lib/client/stores.svelte.ts';
	import type { MaybeKey } from '#lib/types.ts';
	import { getTopicMessages } from '../../routes/api/messages.remote';
	import Message from './Message.svelte';

	interface Props {
		topicId: string;
		key: MaybeKey;
	}
	const { topicId, key }: Props = $props();

	$effect(() => {
		console.log('topic switch, loading messages');
		getTopicMessages({ topicId }).then((m) => messageStore.addHunk(topicId, m));
		messageStore.listenFor(topicId);
	});
</script>

<ul class="flex-1 space-y-1 overflow-y-auto py-4">
	{#each messageStore.get(topicId) as message (message.id)}
		<Message {message} {key} />
	{/each}
</ul>
