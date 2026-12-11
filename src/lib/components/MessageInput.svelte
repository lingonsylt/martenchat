<script lang="ts">
	import { encryptString } from '#lib/client/crypto.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import type { UUID } from 'crypto';
	import { sendMessage } from '../../routes/api/messages.remote';
	import LimitedInput from './LimitedInput.svelte';
	import { messageStore } from '#lib/client/stores.svelte.ts';
	import { keys } from '#lib/client/keys.svelte.ts';

	interface Props {
		roomId: string;
		topicId: UUID;
		replyToId?: UUID;
	}
	const { topicId, roomId, replyToId }: Props = $props();

	let input = $state('');

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		const trimmed = trimToLimit('message', input); // Redundant or good practice?
		input = '';
		const contentEncrypted = await encryptString(await keys.awaitRoom(roomId), trimmed);
		try {
			const message = await sendMessage({ topicId, contentEncrypted, replyToId });
			messageStore.addSingle(topicId, message);
		} catch (e) {
			console.error(e);
		}
	};
</script>

<form
	class="flex items-end gap-2 border-t border-border bg-surface-raised p-3"
	onsubmit={handleSubmit}
>
	<LimitedInput class="input flex-1" placeholder="Send a message" bind:input kind="message" />
	<button type="submit" class="btn btn-primary">Send</button>
</form>
