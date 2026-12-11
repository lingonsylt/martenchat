<script lang="ts">
	import { encryptSymmetricKeyAsymmetrical, importPublicKey } from '#lib/client/crypto.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import { getPublicKey, inviteToRoom } from '../../../routes/api/connect.remote';
	import NumericInput from '../NumericInput.svelte';

	interface Props {
		roomId: string;
	}

	const { roomId }: Props = $props();

	let code = $state('');

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		const publicKeyBytes = await getPublicKey({ code });
		const publicKey = await importPublicKey(publicKeyBytes);
		console.log(publicKeyBytes);
		const roomKey = await keys.awaitRoom(roomId);
		const roomKeyEncrypted = await encryptSymmetricKeyAsymmetrical(publicKey, roomKey);
		await inviteToRoom({ code, roomId, roomKeyEncrypted });
		console.log('Invite sent');
	};
</script>

<form onsubmit={handleSubmit} class="flex flex-col gap-4">
	<h2 class="modal-title">Invite to room</h2>
	<label class="label">
		Invite Code
		<NumericInput length={6} segments={2} bind:input={code} class="input" />
	</label>
	<button type="submit" class="btn btn-primary">Send Invite</button>
</form>
