<script lang="ts">
	import { keys } from '#lib/client/keys.svelte.ts';
	import MessageInput from '#lib/components/MessageInput.svelte';
	import type { UUID } from 'crypto';
	import { getTopicMessages } from '../../../../api/messages.remote';
	import { messageStore } from '#lib/client/stores.svelte.js';
	import MessageList from '#lib/components/MessageList.svelte';

	const { params } = $props();

	const topicId = $derived(params.topicId);

	$effect(() => {
		getTopicMessages({ topicId }).then((m) => messageStore.add(topicId, m));
		// for await (const newMessage of getLiveMessages({ topicId })) {
		// 	addToMessageStore(params.topicId, newMessage);
		// }
	});

	const key = $derived(keys.getRoom(params.roomId));
</script>

<div class="flex h-full w-full flex-col">
	<MessageList {topicId} {key} />
	<MessageInput topicId={params.topicId as UUID} {key} />
</div>
