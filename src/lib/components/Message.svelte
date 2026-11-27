<script lang="ts">
	import { getMemberName } from '#lib/client/state.svelte.ts';
	import type { Message } from '#lib/types.ts';
	import Cryptext from './Cryptext.svelte';

	interface Props {
		message: Message;
		key: CryptoKey;
	}

	const { message, key }: Props = $props();

	const nameEncrypted = $derived(getMemberName(message.authorId));
</script>

<article>
	{#if nameEncrypted}
		<Cryptext encr={nameEncrypted} {key} kind="name" />
	{:else}
		no name fruzz
	{/if}
	<Cryptext encr={message.contentEncrypted} {key} kind="message" />
	{#if message.edited}
		(edited)
	{/if}
</article>
