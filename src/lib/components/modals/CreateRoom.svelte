<script lang="ts">
	import {
		encryptString,
		encryptSymmetricKeySymmetrical,
		generateSymmetricKey
	} from '#lib/client/crypto.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import { createRoom } from '../../../routes/api/rooms.remote';
	import LimitedInput from '../LimitedInput.svelte';

	let roomName = $state('');
	let userAlias = $state('');

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		console.log('create room submit');
		const trimmedName = trimToLimit('message', roomName); // Redundant or good practice?
		const trimmedAlias = trimToLimit('message', userAlias); // Redundant or good practice?

		const roomKey = await generateSymmetricKey();

		console.log('room key generated');

		const roomNameEncrypted = await encryptString(roomKey, trimmedName);
		const ownerNameEncrypted = await encryptString(roomKey, trimmedAlias);

		console.log('names encrypted', roomNameEncrypted, ownerNameEncrypted);

		const masterKey = await keys.awaitMaster();
		const roomKeyForOwner = await encryptSymmetricKeySymmetrical(masterKey!, roomKey);
		console.log('room key encrypted for owner');

		await createRoom({ roomNameEncrypted, ownerNameEncrypted, roomKeyForOwner });
		console.log('done');
	};
</script>

<form class="flex flex-col gap-4" onsubmit={handleSubmit}>
	<h2 class="modal-title">Create your own room</h2>
	<label class="label">
		Name
		<LimitedInput bind:input={roomName} kind="name" class="input" />
	</label>
	<label class="label">
		What do you want to be called in this room?
		<LimitedInput bind:input={userAlias} kind="name" class="input" />
	</label>
	<button type="submit" class="btn btn-primary">Create</button>
</form>
