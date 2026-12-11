<script lang="ts">
	import { keys } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { getAccountData } from '../../routes/api/account.remote';
	import Cryptext from './Cryptext.svelte';
	import Settings from './modals/Settings.svelte';

	const account = $derived(await getAccountData()); // Does derive do anything here?
</script>

<div class="flex items-center gap-3 border-t border-border bg-mist-800/60 p-3">
	<div class="flex min-w-0 flex-1 flex-col">
		<Cryptext encr={account.nameEncrypted} key={keys.getMaster()} kind="name" />
		<span class="text-xs text-mist-400">{account.accountNumber}</span>
	</div>
	<button onclick={() => openModal(Settings)} class="btn btn-ghost px-2 py-1 text-xs"
		>Settings</button
	>
</div>
