<script lang="ts">
	import { encryptString } from '#lib/client/crypto.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import type { UUID } from 'crypto';
	import { sendMessage } from '../../routes/api/messages.remote';
	import LimitedInput from './LimitedInput.svelte';
	import type { MaybePendingKey } from '#lib/types.ts';
	import { messageStore } from '#lib/client/stores.svelte.ts';

	interface Props {
		key: MaybePendingKey;
		topicId: UUID;
		replyToId?: UUID;
	}
	const { topicId, key, replyToId }: Props = $props();

	let input = $state('');

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		const trimmed = trimToLimit('message', input); // Redundant or good practice?
		input = '';
		const contentEncrypted = await encryptString(await key, trimmed);
		try {
			const message = await sendMessage({ topicId, contentEncrypted, replyToId });
			messageStore.add(topicId, message);
		} catch (e) {
			console.error(e);
		}
	};
</script>

<form class="flex" onsubmit={handleSubmit}>
	<LimitedInput class="flex-1" placeholder="Send a message" bind:input kind="message" />
	<button>Send</button>
</form>
