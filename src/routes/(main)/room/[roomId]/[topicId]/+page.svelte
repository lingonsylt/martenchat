<script lang="ts">
	import { keys } from '#lib/client/keys.svelte.ts';
	import MessageInput from '#lib/components/MessageInput.svelte';
	import type { UUID } from 'crypto';
	import MessageList from '#lib/components/MessageList.svelte';

	const { params } = $props();

	const topicId = $derived(params.topicId);

	const key = $derived(keys.getRoom(params.roomId));
</script>

<div class="flex h-full w-full flex-col">
	<MessageList {topicId} {key} />
	<MessageInput topicId={params.topicId as UUID} roomId={params.roomId} />
</div>
