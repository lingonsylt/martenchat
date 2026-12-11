<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { encryptString } from '#lib/client/crypto.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getRoom } from '../../../routes/api/rooms.remote';
	import { createTopic } from '../../../routes/api/topics.remote';
	import LimitedInput from '../LimitedInput.svelte';

	interface Props {
		roomId: string;
	}
	const { roomId }: Props = $props();

	let name = $state('');
	let submitting = $state(false);

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		// Props are gone once the modal closes, so keep a copy
		const currentRoomId = roomId;
		submitting = true;
		await attempt(async () => {
			const trimmedName = trimToLimit('name', name.trim());
			if (!trimmedName) throw new Error('Please enter a topic name');

			const nameEncrypted = await encryptString(await getRoomKey(currentRoomId), trimmedName);
			const { topicId } = await thenRefresh(
				createTopic({ roomId: currentRoomId, nameEncrypted }),
				getRoom(currentRoomId)
			);
			closeModal();
			await goto(resolve('/(main)/room/[roomId]/[topicId]', { roomId: currentRoomId, topicId }));
		});
		submitting = false;
	};
</script>

<form class="flex flex-col gap-4" onsubmit={handleSubmit}>
	<h2 class="text-lg">Create a topic</h2>
	<label class="flex flex-col gap-1 text-sm">
		Name
		<LimitedInput bind:input={name} autofocus kind="name" required />
	</label>
	<button class="btn btn-accent" disabled={submitting}>Create</button>
</form>
