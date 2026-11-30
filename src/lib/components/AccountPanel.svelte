<script lang="ts">
	import { keys } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { getAccountData } from '../../routes/api/account.remote';
	import Cryptext from './Cryptext.svelte';
	import Settings from './modals/Settings.svelte';

	const account = $derived(await getAccountData()); // Does derive do anything here?
</script>

<div class="flex items-center gap-4 bg-mist-800 text-white">
	<div class="flex flex-col">
		<Cryptext encr={account.nameEncrypted} key={keys.getMaster()} kind="name" />
		{account.accountNumber}
	</div>
	<button onclick={() => openModal(Settings)}>Settings</button>
</div>
