<script lang="ts">
	import { decryptString, encryptString } from '#lib/client/crypto.ts';
	import type { MaybeKey, Message } from '#lib/types.ts';
	import { tick } from 'svelte';
	import { deleteMessage, editMessage } from '../../routes/api/messages.remote';
	import Cryptext from './Cryptext.svelte';
	import LimitedInput from './LimitedInput.svelte';
	import { store } from '#lib/client/stores.svelte.ts';

	interface Props {
		message: Message;
		key: MaybeKey;
	}

	let { message, key }: Props = $props();

	const nameEncrypted = $derived(store.getMemberName(message.authorId));

	const ownMembership = $derived(store.getTopicMembership(message.topicId));
	$inspect(ownMembership);
	const isOwnMessage = $derived(!!ownMembership && message.authorId === ownMembership.id);

	let inputElement: LimitedInput | null = $state(null);
	let isEditing = $state(false);
	let newContent = $state('');
	export const stopEdit = () => (isEditing = false);

	const deleteForm = $derived(deleteMessage.for(message.id));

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

<article
	class={`group flex flex-col gap-1 px-4 py-1.5 ${isOwnMessage ? 'items-end' : 'items-start'}`}
>
	{#if nameEncrypted}
		<span class="px-1 text-xs font-medium text-mist-400"
			><Cryptext encr={nameEncrypted} {key} kind="name" /></span
		>
	{:else}
		<span class="px-1 text-xs font-medium text-mist-600">XXXXX</span>
	{/if}
	{#if !isOwnMessage || !isEditing}
		<div class={`bubble ${isOwnMessage ? 'bubble-own' : 'bubble-other'}`}>
			<Cryptext encr={message.contentEncrypted} {key} kind="message" />
		</div>
		{#if isOwnMessage}
			<div class="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
				<button onclick={startEdit} class="btn btn-ghost px-2 py-0.5 text-xs">Edit</button>
				<form {...deleteForm}>
					<button type="submit" class="btn btn-ghost px-2 py-0.5 text-xs hover:text-rose-400"
						>Delete</button
					>
				</form>
			</div>
		{/if}
	{:else}
		<form onsubmit={finishEdit} class="flex w-full max-w-md flex-col gap-2">
			<LimitedInput kind="message" bind:this={inputElement} bind:input={newContent} class="input" />
			<div class="flex justify-end gap-2">
				<button type="button" onclick={stopEdit} class="btn btn-ghost">Cancel</button>
				<button type="submit" class="btn btn-primary">Done</button>
			</div>
		</form>
	{/if}
	{#if message.edited}
		<span class="px-1 text-[10px] text-mist-500">(edited)</span>
	{/if}
</article>
