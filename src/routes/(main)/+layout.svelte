<script lang="ts">
	import { decryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { getMasterKey, rawGetMasterKey, setRoomKey } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import AccountPanel from '#lib/components/AccountPanel.svelte';
	import ModalHost from '#lib/components/ModalHost.svelte';
	import ReAuth from '#lib/components/modals/ReAuth.svelte';
	import RoomList from '#lib/components/RoomList.svelte';
	import type { LayoutProps } from '../$types';
	import { getMemberships } from './remote';

	let { children }: LayoutProps = $props();

	// This whole thing is janky as hell
	const masterKey = getMasterKey();

	const memberships = await getMemberships();
	$effect(() => {
		if (memberships) {
			for (const membership of memberships) {
				if (!membership.room) throw new Error('Membership without room');
				masterKey
					.then((key) => decryptSymmetricKeySymmetrical(key, membership.roomKeyEncrypted))
					.then((roomKey) => setRoomKey(membership.room!.id, roomKey));
			}
		}
	});
	const rawMasterKey = $derived(rawGetMasterKey());
	$effect(() => {
		if (!rawMasterKey) openModal(ReAuth, {}, false);
	});
</script>

<div class="fixed inset-x-0 top-0 flex h-dvh items-stretch justify-stretch">
	<aside class="flex flex-col border-r">
		<RoomList {memberships} />
		<AccountPanel />
	</aside>
	<div class="flex-1">
		{@render children()}
	</div>
</div>
<ModalHost />
