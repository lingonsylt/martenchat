<script lang="ts">
	import { decryptString, encryptString } from '#lib/client/crypto.ts';
	import type { MaybeKey, Message } from '#lib/types.ts';
	import { tick } from 'svelte';
	import { editMessage } from '../../routes/api/messages.remote';
	import Cryptext from './Cryptext.svelte';
	import LimitedInput from './LimitedInput.svelte';
	import { store } from '#lib/client/stores.svelte.ts';

	interface Props {
		message: Message;
		key: MaybeKey;
	}

	let { message, key }: Props = $props();

	const nameEncrypted = $derived(store.getMemberName(message.authorId));

	let inputElement: LimitedInput | null = $state(null);
	let isEditing = $state(false);
	let newContent = $state('');
	export const stopEdit = () => (isEditing = false);

	const startEdit = async () => {
		if (!key) return;
		newContent = await decryptString(key, message.contentEncrypted);
		isEditing = true;
		await tick();
		inputElement?.focus();
	};

	const finishEdit = async (e: SubmitEvent) => {
		e.preventDefault();
		if (!key) return;
		const oldContent = await decryptString(key, message.contentEncrypted);
		if (newContent === oldContent) {
			stopEdit();
			return;
		}
		const contentEncrypted = await encryptString(key, newContent);
		isEditing = false;
		const oldMessage = message;
		message = { ...message, contentEncrypted, edited: true };
		try {
			message = await editMessage({
				messageId: message.id,
				contentEncrypted
			});
			console.log('message edit success');
		} catch (err) {
			console.error('Failed to edit message', err);
			message = oldMessage;
		}
		stopEdit();
	};
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && stopEdit()} />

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
			<button type="button" onclick={stopEdit}>Cancel</button>
			<button type="submit">Done</button>
		</form>
	{/if}
	{#if message.edited}
		(edited)
	{/if}
</article>
