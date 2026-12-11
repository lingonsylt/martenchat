<script lang="ts">
	import {
		encryptString,
		encryptSymmetricKeySymmetrical,
		generateSymmetricKey
	} from '#lib/client/crypto.ts';
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import { createRoom } from '../../../routes/api/rooms.remote';
	import { getMemberships } from '../../../routes/(main)/remote';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import LimitedInput from '../LimitedInput.svelte';

	let roomName = $state('');
	let userAlias = $state('');

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		const trimmedName = trimToLimit('name', roomName);
		const trimmedAlias = trimToLimit('name', userAlias);

		const roomKey = await generateSymmetricKey();

		const roomNameEncrypted = await encryptString(roomKey, trimmedName);
		const ownerNameEncrypted = await encryptString(roomKey, trimmedAlias);

		const roomKeyForOwner = await encryptSymmetricKeySymmetrical(await getMasterKey(), roomKey);

		await createRoom({ roomNameEncrypted, ownerNameEncrypted, roomKeyForOwner }).updates(
			getMemberships()
		);
		closeModal();
	};
</script>

<form class="flex flex-col" onsubmit={handleSubmit}>
	<h2>Create your own room</h2>
	<label class="flex flex-col">
		Name
		<LimitedInput bind:input={roomName} kind="name" />
	</label>
	<label class="flex flex-col">
		What do you want to be called in this room?
		<LimitedInput bind:input={userAlias} kind="name" />
	</label>
	<button>Create</button>
</form>
