<script lang="ts">
	import { encryptString } from '#lib/client/crypto.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import { createTopic } from '../../../routes/api/topics.remote';
	import { getRoom } from '../../../routes/api/rooms.remote';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import LimitedInput from '../LimitedInput.svelte';

	interface Props {
		roomId: string;
	}
	const { roomId }: Props = $props();

	let name = $state('');

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		const trimmedName = trimToLimit('name', name);

		const nameEncrypted = await encryptString(await getRoomKey(roomId), trimmedName);

		await createTopic({ roomId, nameEncrypted }).updates(getRoom(roomId));
		closeModal();
	};
</script>

<form class="flex flex-col" onsubmit={handleSubmit}>
	<h2>Create a topic</h2>
	<label class="flex flex-col">
		Name
		<!-- Autofocus is not working here for some reason -->
		<LimitedInput bind:input={name} autofocus kind="name" />
	</label>
	<button>Create</button>
</form>
