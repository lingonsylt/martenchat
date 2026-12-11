<script lang="ts">
	import { decryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { store } from '#lib/client/stores.svelte.ts';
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
		store.addMemberships(memberships);
	});
</script>

<div class="fixed inset-x-0 top-0 flex h-dvh items-stretch justify-stretch">
	<aside class="flex w-64 flex-col border-r border-border bg-surface-raised">
		<RoomList {memberships} />
		<AccountPanel />
	</aside>
	<div class="flex-1">
		{@render children()}
	</div>
</div>
<ModalHost />
