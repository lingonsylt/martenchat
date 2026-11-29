<script lang="ts">
	import { getRoomKey } from '#lib/client/keys.svelte.js';
	import Message from '#lib/components/Message.svelte';
	import MessageInput from '#lib/components/MessageInput.svelte';
	import type { UUID } from 'crypto';
	import { getLiveMessages, getTopicMessages } from '../../../../api/messages.remote';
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
