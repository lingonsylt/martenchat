<script lang="ts">
	import { getMemberName } from '#lib/client/state.svelte.ts';
	import type { MaybePendingKey, Message } from '#lib/types.ts';
	import Cryptext from './Cryptext.svelte';

	interface Props {
		message: Message;
		key: MaybePendingKey;
	}

	const { message, key }: Props = $props();

	// authorId is null when the author's account has been deleted
	const nameEncrypted = $derived(message.authorId ? getMemberName(message.authorId) : null);
</script>

<article>
	{#if nameEncrypted}
		<Cryptext encr={nameEncrypted} {key} kind="name" />
	{:else if !message.authorId}
		deleted user
	{:else}
		no name
	{/if}
	<Cryptext encr={message.contentEncrypted} {key} kind="message" />
	{#if message.edited}
		(edited)
	{/if}
</article>
