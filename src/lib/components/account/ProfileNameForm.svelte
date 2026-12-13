<script lang="ts">
	import { encryptString } from '#lib/client/crypto.ts';
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { decryptProfileName, type Account } from '#lib/client/profile.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import { untrack } from 'svelte';
	import { getAccountData, updateProfile } from '../../../routes/api/account.remote';
	import LimitedInput from '../LimitedInput.svelte';

	// Only rendered in the browser (the master key does not exist on the server)
	interface Props {
		account: Account;
	}
	const { account }: Props = $props();

	const masterKey = getMasterKey();
	const currentName = await untrack(() =>
		masterKey.then((key) => decryptProfileName(account, key)).catch(() => '')
	);

	let name = $state(currentName);
	let busy = $state(false);

	const saveName = async (e: SubmitEvent) => {
		e.preventDefault();
		busy = true;
		await attempt(async () => {
			const trimmed = trimToLimit('name', name.trim());
			if (!trimmed) throw new Error('Please enter a name');
			const nameEncrypted = await encryptString(await masterKey, trimmed);
			await thenRefresh(updateProfile({ nameEncrypted }), getAccountData());
		}, 'Name saved');
		busy = false;
	};
</script>

<form class="flex max-w-md items-end gap-2" onsubmit={saveName}>
	<label class="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
		Name
		<LimitedInput bind:input={name} kind="name" required class="w-full font-normal" />
	</label>
	<button class="btn btn-accent h-[42px] px-4" disabled={busy}>Save</button>
</form>
