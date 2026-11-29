<script lang="ts">
	import { getRoomKey } from '#lib/client/keys.js';
	import MessageInput from '#lib/components/MessageInput.svelte';
	import type { UUID } from 'crypto';
	import { getTopicMessages } from '../../../../api/messages.remote';
	import { messageStore } from '#lib/client/stores.svelte.js';

	const { params } = $props();

	const topicId = $derived(params.topicId);

	$effect(() => {
		getTopicMessages({ topicId }).then((m) => messageStore.add(topicId, m));
		// for await (const newMessage of getLiveMessages({ topicId })) {
		// 	addToMessageStore(params.topicId, newMessage);
		// }
	});

	const key = $derived(getRoomKey(params.roomId));
</script>

<div class="flex h-full w-full flex-col">
	<ul class="flex-1 overflow-scroll">
		{#each messageStore.get(topicId) as message (message.id)}
			<Message {message} {key} />
		{/each}
	</ul>
	<MessageInput topicId={params.topicId as UUID} {key} />
</div>
