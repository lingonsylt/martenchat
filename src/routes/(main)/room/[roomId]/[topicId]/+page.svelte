<script lang="ts">
	import { getRoomKey } from '#lib/client/secrets.svelte.js';
	import Cryptext from '#lib/components/Cryptext.svelte';
	import { getTopicMessages } from '../../../../api/messages.remote';

	const { params } = $props();

	// TODO make messages better (update live etc)
	const messages = $derived(await getTopicMessages({ topicId: params.topicId }));

	const key = $derived(getRoomKey(params.roomId));
</script>

{#if key}
	<ul>
		{#each messages as message (message.id)}
			<article>
				<Cryptext encr={message.contentEncrypted} {key} kind="message" />
			</article>
		{/each}
	</ul>
{/if}
