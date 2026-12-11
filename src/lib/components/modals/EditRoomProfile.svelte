<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { decryptString } from '#lib/client/crypto.ts';
	import { getMasterKey, getRoomKey } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { buildMembershipProfile, getAccountAvatar, type AvatarChoice } from '#lib/client/profile.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { LogOut } from '@lucide/svelte';
	import { untrack } from 'svelte';
	import { getAccountData } from '../../../routes/api/account.remote';
	import { getRoom, leaveRoom, updateMembershipProfile } from '../../../routes/api/rooms.remote';
	import { getMemberships } from '../../../routes/(main)/remote';
	import ProfileFields from '../ProfileFields.svelte';

	interface Props {
		roomId: string;
		nameEncrypted: Uint8Array;
		hasAvatar: boolean;
		isOwner: boolean;
	}
	const { roomId, nameEncrypted, hasAvatar, isOwner }: Props = $props();

	const account = $derived(await getAccountData());

	const currentName = await untrack(() =>
		getRoomKey(roomId)
			.then((key) => decryptString(key, nameEncrypted))
			.catch(() => '')
	);

	let name = $state(currentName);
	let avatar = $state<AvatarChoice>(untrack(() => (hasAvatar ? { kind: 'keep' } : { kind: 'none' })));
	let submitting = $state(false);

	const save = async (e: SubmitEvent) => {
		e.preventDefault();
		submitting = true;
		await attempt(async () => {
			const profile = await buildMembershipProfile({
				name,
				avatar,
				account,
				masterKey: await getMasterKey(),
				roomKey: await getRoomKey(roomId)
			});
			await thenRefresh(updateMembershipProfile({ roomId, ...profile }), getRoom(roomId));
			closeModal();
		}, 'Room profile saved');
		submitting = false;
	};

	const leave = async () => {
		if (!confirm('Leave this room? You need a new invite or connector to join again.')) return;
		const done = await attempt(async () => {
			await thenRefresh(leaveRoom(roomId), getMemberships());
			return true;
		});
		if (done) {
			closeModal();
			await goto(resolve('/(main)'));
		}
	};
</script>

<form class="flex flex-col gap-4" onsubmit={save}>
	<h2 class="text-lg">Your profile in this room</h2>
	<ProfileFields bind:name bind:avatar hasProfileAvatar={!!getAccountAvatar(account)} canKeep={hasAvatar} />
	<button class="btn btn-accent" disabled={submitting}>Save</button>
</form>

{#if !isOwner}
	<div class="mt-6 border-t border-line pt-4">
		<button class="btn btn-danger" onclick={leave}><LogOut class="size-4" /> Leave room</button>
	</div>
{/if}
