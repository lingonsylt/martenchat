<script lang="ts">
	import {
		decryptPrivateKey,
		decryptSymmetricKeyAsymmetrical,
		encryptString,
		encryptSymmetricKeySymmetrical
	} from '#lib/client/crypto.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import type { RoomInvite } from '#lib/types.ts';
	import { acceptRoomInvite } from '../../../routes/api/connect.remote';
	import LimitedInput from '../LimitedInput.svelte';

	interface Props {
		invite: RoomInvite;
	}
	const { invite }: Props = $props();

	let userAlias = $state('');

	const handleAccept = async () => {
		const masterKey = await keys.awaitMaster();
		const privateKey = await decryptPrivateKey(masterKey, invite.privateKeyEncrypted);
		const roomKey = await decryptSymmetricKeyAsymmetrical(privateKey, invite.roomKeyEncrypted);

		const nameEncrypted = await encryptString(roomKey, userAlias);

		const roomKeyEncrypted = await encryptSymmetricKeySymmetrical(masterKey, roomKey);

		await acceptRoomInvite({ inviteId: invite.id, nameEncrypted, roomKeyEncrypted });
	};
</script>

<form class="flex flex-col gap-4">
	<h2 class="modal-title">Accept invite</h2>
	<p class="code-display">{invite.codeUsed}</p>
	<label class="label">
		What do you want to be called in this room?
		<LimitedInput kind="name" bind:input={userAlias} class="input" />
	</label>
	<div class="flex justify-end gap-2">
		<button type="button" onclick={closeModal} class="btn btn-ghost">Cancel</button>
		<button type="button" onclick={handleAccept} class="btn btn-primary">Accept</button>
	</div>
</form>
