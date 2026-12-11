<script lang="ts">
	import { decryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { getMasterKey, rawGetMasterKey, setRoomKey } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { ensureKeyPair } from '#lib/client/profile.ts';
	import { toastError } from '#lib/client/toast.svelte.ts';
	import AccountPanel from '#lib/components/AccountPanel.svelte';
	import LiveUpdates from '#lib/components/LiveUpdates.svelte';
	import SearchPalette from '#lib/components/SearchPalette.svelte';
	import { Menu, Search } from '@lucide/svelte';
	import { page } from '$app/state';
	import ModalHost from '#lib/components/ModalHost.svelte';
	import ReAuth from '#lib/components/modals/ReAuth.svelte';
	import RoomList from '#lib/components/RoomList.svelte';
	import { getAccountData } from '../api/account.remote';
	import type { LayoutProps } from './$types';
	import { getMemberships } from './remote';
	import { resolve } from '$app/paths';

	let { children }: LayoutProps = $props();

	const masterKey = getMasterKey();

	let search = $state<SearchPalette>();

	// On small screens the sidebar is a drawer, closed again after navigating
	let menuOpen = $state(false);
	$effect(() => {
		void page.url.pathname;
		menuOpen = false;
	});
	const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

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

<div class="fixed inset-0 flex">
	{#if menuOpen}
		<button class="fixed inset-0 z-20 bg-black/70 md:hidden" aria-label="Close menu" onclick={() => (menuOpen = false)}></button>
	{/if}
	<aside
		class={[
			'fixed inset-y-0 left-0 z-30 flex w-64 shrink-0 flex-col border-r border-line bg-black transition-transform md:static md:translate-x-0',
			menuOpen ? 'translate-x-0' : '-translate-x-full'
		]}
	>
		<div class="flex items-center gap-2 border-b border-line px-4 py-3">
			<span class="size-2.5 rounded-full bg-accent"></span>
			<a href={resolve('/(main)')} class="text-lg font-bold tracking-tight">mårtenchat</a>
		</div>
		<button
			class="mx-3 mt-3 flex items-center gap-2 rounded border border-line px-3 py-1.5 text-sm text-muted transition-colors hover:border-neutral-500 hover:text-white"
			onclick={() => search?.show()}
			aria-label="Search"
		>
			<Search class="size-4 text-accent" />
			<span class="flex-1 text-left">Search</span>
			<kbd class="rounded border border-line px-1 text-xs">{isMac ? '⌘' : 'Ctrl'} K</kbd>
		</button>
		<RoomList {memberships} />
		<AccountPanel {account} />
	</aside>
	<main class="flex min-w-0 flex-1 flex-col">
		<div class="flex items-center gap-2 border-b border-line px-3 py-2 md:hidden">
			<button class="btn-icon" aria-label="Open menu" onclick={() => (menuOpen = true)}>
				<Menu class="size-5" />
			</button>
			<span class="size-2 rounded-full bg-accent"></span>
			<span class="font-bold tracking-tight">mårtenchat</span>
			<button class="btn-icon ml-auto" aria-label="Search" onclick={() => search?.show()}>
				<Search class="size-5 text-accent" />
			</button>
		</div>
		<div class="flex min-h-0 min-w-0 flex-1">
			{@render children()}
		</div>
	</main>
</div>
<LiveUpdates {memberships} />
<SearchPalette {memberships} bind:this={search} />
<ModalHost />
