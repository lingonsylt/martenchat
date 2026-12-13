<script lang="ts">
	import { decryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { getMasterKey, rawGetMasterKey, setRoomKey } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { ensureKeyPair } from '#lib/client/profile.ts';
	import { toastError } from '#lib/client/toast.svelte.ts';
	import LiveUpdates from '#lib/components/LiveUpdates.svelte';
	import SearchPalette from '#lib/components/SearchPalette.svelte';
	import { page } from '$app/state';
	import ModalHost from '#lib/components/ModalHost.svelte';
	import ReAuth from '#lib/components/modals/ReAuth.svelte';
	import Rail from '#lib/components/Rail.svelte';
	import { getAccountData } from '../api/account.remote';
	import type { LayoutProps } from './$types';
	import { getMemberships } from './remote';

	let { children }: LayoutProps = $props();

	const masterKey = getMasterKey();

	let search = $state<SearchPalette>();

	const memberships = $derived(await getMemberships());
	const account = $derived(await getAccountData());

	// Decrypt the room keys of all rooms once the master key is available
	$effect(() => {
		for (const membership of memberships) {
			const room = membership.room;
			if (!room) continue;
			masterKey
				.then((key) => decryptSymmetricKeySymmetrical(key, membership.roomKeyEncrypted))
				.then((roomKey) => setRoomKey(room.id, roomKey))
				.catch(toastError);
		}
	});

	const rawMasterKey = $derived(rawGetMasterKey());

	// The master key only lives in memory, so it has to be re-derived after a reload
	$effect(() => {
		if (!rawMasterKey) openModal(ReAuth, {}, false);
	});

	// Make sure the user can receive invites
	$effect(() => {
		if (rawMasterKey && !account.publicKey) {
			ensureKeyPair(account, rawMasterKey)
				.then(() => getAccountData().refresh())
				.catch(toastError);
		}
	});
</script>

<div class="fixed inset-0 flex bg-rail">
	<!-- On small screens an open topic takes the whole screen -->
	<Rail {memberships} {account} onSearch={() => search?.show()} class={page.params.topicId ? 'max-md:hidden' : ''} />
	<main class="flex min-w-0 flex-1">
		{@render children()}
	</main>
</div>
<LiveUpdates {memberships} />
<SearchPalette {memberships} bind:this={search} />
<ModalHost />
