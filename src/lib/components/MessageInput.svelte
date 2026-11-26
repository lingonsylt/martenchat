<script lang="ts">
	import { encryptString } from '#lib/client/crypto.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import type { UUID } from 'crypto';
	import { sendMessage } from '../../routes/api/messages.remote';

	interface Props {
		roomKey: CryptoKey;
		topicId: UUID;
		replyToId?: UUID;
	}
	const { topicId, roomKey, replyToId }: Props = $props();

	let input = $state('');

	$effect(() => {
		if (input.length > 0) {
			input = trimToLimit('message', input);
		}
	});

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		const trimmed = trimToLimit('message', input); // Redundant or good practice?
		const contentEncrypted = await encryptString(roomKey, trimmed);
		await sendMessage({ topicId, contentEncrypted, replyToId });
	};
</script>

<form onsubmit={handleSubmit}>
	<input type="text" placeholder="Send a message" bind:value={input} />
</form>
