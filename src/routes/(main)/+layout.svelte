<script lang="ts">
	import { decryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import AccountPanel from '#lib/components/AccountPanel.svelte';
	import ModalHost from '#lib/components/ModalHost.svelte';
	import ReAuth from '#lib/components/modals/ReAuth.svelte';
	import RoomList from '#lib/components/RoomList.svelte';
	import type { LayoutProps } from '../$types';
	import { getMemberships } from './remote';

	let { children }: LayoutProps = $props();

	// This whole thing is janky as hell

	$effect(() => {
		const masterKey = keys.getMaster();
		if (!masterKey) openModal(ReAuth, {}, false);
	});

	const memberships = await getMemberships();
	$effect(() => {
		if (memberships) {
			console.log('niche');
			for (const membership of memberships) {
				if (!membership.room) throw new Error('Membership without room');
				keys
					.awaitMaster()
					.then((key) => decryptSymmetricKeySymmetrical(key, membership.roomKeyEncrypted))
					.then((roomKey) => keys.setRoom(membership.room!.id, roomKey));
			}
		}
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
