<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { encryptString, encryptSymmetricKeySymmetrical, generateSymmetricKey } from '#lib/client/crypto.ts';
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { buildMembershipProfile, getAccountAvatar, loadProfileDefaults, type AvatarChoice } from '#lib/client/profile.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { getAccountData } from '../../../routes/api/account.remote';
	import { createRoom } from '../../../routes/api/rooms.remote';
	import { getMemberships } from '../../../routes/(main)/remote';
	import LimitedInput from '../LimitedInput.svelte';
	import { untrack } from 'svelte';
	import ProfileFields from '../ProfileFields.svelte';

	const account = $derived(await getAccountData());
	const hasProfileAvatar = $derived(!!getAccountAvatar(account));

	// Default to the user's profile
	const profile = await untrack(() => loadProfileDefaults(account));

	let roomName = $state('');
	let userAlias = $state(profile.name);
	let avatar = $state<AvatarChoice>(profile.avatar);
	let submitting = $state(false);

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		submitting = true;
		await attempt(async () => {
			const trimmedName = trimToLimit('name', roomName.trim());
			if (!trimmedName) throw new Error('Please enter a room name');

			const masterKey = await getMasterKey();
			const roomKey = await generateSymmetricKey();

			const roomNameEncrypted = await encryptString(roomKey, trimmedName);
			const profile = await buildMembershipProfile({ name: userAlias, avatar, account, masterKey, roomKey });
			const roomKeyForOwner = await encryptSymmetricKeySymmetrical(masterKey, roomKey);

			const { roomId } = await thenRefresh(createRoom({
				roomNameEncrypted,
				ownerNameEncrypted: profile.nameEncrypted,
				roomKeyForOwner,
				ownerAvatar: profile.avatar
			}), getMemberships());
			closeModal();
			await goto(resolve('/(main)/room/[roomId]', { roomId }));
		});
		submitting = false;
	};
</script>

<form class="flex flex-col gap-4" onsubmit={handleSubmit}>
	<h2 class="text-lg">Create a room</h2>
	<label class="flex flex-col gap-1 text-sm">
		Room name
		<!-- svelte-ignore a11y_autofocus -->
		<LimitedInput bind:input={roomName} kind="name" required autofocus />
	</label>
	<ProfileFields bind:name={userAlias} bind:avatar {hasProfileAvatar} />
	<button class="btn btn-accent" disabled={submitting}>Create</button>
</form>
