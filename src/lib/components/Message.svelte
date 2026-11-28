<script lang="ts">
	import { decryptString, encryptString } from '#lib/client/crypto.ts';
	import { getMemberName } from '#lib/client/stores.svelte.ts';
	import type { MaybePendingKey, Message } from '#lib/types.ts';
	import { tick } from 'svelte';
	import { editMessage } from '../../routes/api/messages.remote';
	import Cryptext from './Cryptext.svelte';
	import LimitedInput from './LimitedInput.svelte';

	interface Props {
		message: Message;
		key: MaybePendingKey;
	}

	let { message, key }: Props = $props();

	const nameEncrypted = $derived(getMemberName(message.authorId));

	let inputElement: LimitedInput | null = $state(null);
	let isEditing = $state(false);
	let newContent = $state('');

	const startEdit = async () => {
		newContent = await decryptString(await key, message.contentEncrypted);
		isEditing = true;
		await tick();
		inputElement?.focus();
	};

	const finishEdit = async (e: SubmitEvent) => {
		e.preventDefault();
		const oldContent = await decryptString(await key, message.contentEncrypted);
		if (newContent !== oldContent) {
			const contentEncrypted = await encryptString(await key, newContent);
			message = await editMessage({ messageId: message.id, contentEncrypted });
		}
		isEditing = false;
	};
</script>

<article>
	{#if nameEncrypted}
		<Cryptext encr={nameEncrypted} {key} kind="name" />
	{:else}
		no name
	{/if}
	{#if !isEditing}
		<Cryptext encr={message.contentEncrypted} {key} kind="message" />
		<button onclick={startEdit}>Edit</button>
	{:else}
		<form onsubmit={finishEdit}>
			<LimitedInput kind="message" bind:this={inputElement} bind:input={newContent} />
			<button>Done</button>
		</form>
	{/if}
	{#if message.edited}
		(edited)
	{/if}
</article>
