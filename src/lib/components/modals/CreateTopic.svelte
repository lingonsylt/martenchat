<script lang="ts">
	import { encryptString } from '#lib/client/crypto.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import { createTopic } from '../../../routes/api/topics.remote';
	import LimitedInput from '../LimitedInput.svelte';

	interface Props {
		roomId: string;
	}
	const { roomId }: Props = $props();

	let name = $state('');

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		console.log('create topic submit');
		const trimmedName = trimToLimit('message', name); // Redundant or good practice?

		const nameEncrypted = await encryptString(await getRoomKey(roomId), trimmedName);

		console.log('topic name encrypted', nameEncrypted);

		await createTopic({ roomId, nameEncrypted });
		console.log('done');
	};
</script>

<form class="flex flex-col" onsubmit={handleSubmit}>
	<h2>Create your own room</h2>
	<label class="flex flex-col">
		Name
		<!-- Autofocus is not working here for some reason -->
		<LimitedInput bind:input={name} autofocus kind="name" />
	</label>
	<button>Create</button>
</form>
