<script lang="ts">
	import { getRoomKey } from '#lib/client/secrets.svelte.js';
	import Message from '#lib/components/Message.svelte';
	import MessageInput from '#lib/components/MessageInput.svelte';
	import type { UUID } from 'crypto';
	import { getTopicMessages } from '../../../../api/messages.remote';

	const { params } = $props();

	// TODO make messages better (update live etc)
	const messages = $derived(await getTopicMessages({ topicId: params.topicId }));
	const key = $derived(getRoomKey(params.roomId));
</script>

{#if key}
	<ul>
		{#each messages as message (message.id)}
			<Message {message} {key} />
		{/each}
	</ul>
	<MessageInput topicId={params.topicId as UUID} {key} />
{/if}
