<script lang="ts">
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { getAccountData } from '../../routes/api/account.remote';
	import Cryptext from './Cryptext.svelte';
	import Settings from './modals/Settings.svelte';

	const account = $derived(await getAccountData()); // Does derive do anything here?
	const masterKey = $derived(getMasterKey());
</script>

<div class="flex items-center gap-4 bg-mist-800 text-white">
	<div class="flex flex-col">
		<Cryptext encr={account.nameEncrypted} key={masterKey} kind="name" />
		{account.accountNumber}
	</div>
	<button onclick={() => openModal(Settings)}>Settings</button>
</div>
