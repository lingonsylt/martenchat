<script lang="ts">
	import { refreshRoomBeforeOpening, thenRefresh } from '#lib/client/refresh.ts';
	import { encryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { getMasterKey, setRoomKey } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { buildMembershipProfile, getAccountAvatar, loadProfileDefaults, type AvatarChoice } from '#lib/client/profile.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { acceptInvite, getAccountData, getInvites } from '../../../routes/api/account.remote';
	import { getRoom } from '../../../routes/api/rooms.remote';
	import { getMemberships } from '../../../routes/(main)/remote';
	import ProfileFields from '../ProfileFields.svelte';

	interface Props {
		inviteId: string;
		roomName: string;
		roomKey: CryptoKey;
	}
	const { inviteId, roomName, roomKey }: Props = $props();

	const account = $derived(await getAccountData());
	const hasProfileAvatar = $derived(!!getAccountAvatar(account));

	// Default to the user's profile
	const profile = await untrack(() => loadProfileDefaults(account));

	let name = $state(profile.name);
	let avatar = $state<AvatarChoice>(profile.avatar);
	let submitting = $state(false);


	const accept = async (e: SubmitEvent) => {
		e.preventDefault();
		submitting = true;
		await attempt(async () => {
			const masterKey = await getMasterKey();
			const profile = await buildMembershipProfile({ name, avatar, account, masterKey, roomKey });
			const roomKeyEncrypted = await encryptSymmetricKeySymmetrical(masterKey, roomKey);

			const { roomId } = await thenRefresh(acceptInvite({
				inviteId,
				nameEncrypted: profile.nameEncrypted,
				roomKeyEncrypted,
				avatar: profile.avatar
			}), getMemberships(), getInvites());

			setRoomKey(roomId, roomKey);
			closeModal();
			await refreshRoomBeforeOpening(getRoom(roomId));
			await goto(resolve('/(main)/room/[roomId]', { roomId }));
		});
		submitting = false;
	};
</script>

<form class="flex flex-col gap-4" onsubmit={accept}>
	<h2 class="text-lg">Join <span class="text-accent">{roomName}</span></h2>
	<ProfileFields bind:name bind:avatar {hasProfileAvatar} />
	<button class="btn btn-accent" disabled={submitting}>Accept invite</button>
</form>
