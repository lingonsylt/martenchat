<script lang="ts">
	import {
		deriveAuthKey,
		deriveMasterKey,
		encryptString,
		passphraseToKey
	} from '#lib/client/crypto.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import NumericInput from '#lib/components/NumericInput.svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { login, register } from '../api/auth.remote';

	let registerChecked = $state(false);

	let name = $state('');
	let accountNumber = $state('');
	let passphrase = $state('');

	const handleLogin = async (e: SubmitEvent) => {
		e.preventDefault();
		const baseKey = await passphraseToKey(passphrase);
		const authKey = await deriveAuthKey(baseKey);
		try {
			const { ok } = await login({ accountNumber, authKey });
			if (!ok) throw new Error('Auth failed');

			console.log('auth success');
			keys.setMaster(await deriveMasterKey(baseKey));
			await goto(resolve('/(main)'));
		} catch (error) {
			console.log(error);
		}
	};
	const handleRegister = async (e: SubmitEvent) => {
		e.preventDefault();
		const baseKey = await passphraseToKey(passphrase);
		const authKey = await deriveAuthKey(baseKey);
		const masterKey = await deriveMasterKey(baseKey);
		const nameEncrypted = await encryptString(masterKey, name);
		try {
			const { ok, accountNumber } = await register({ nameEncrypted, authKey });
			if (!ok) throw new Error('Auth failed');

			console.log('auth success', accountNumber!);
			keys.setMaster(masterKey);
			await goto(resolve('/(main)'));
		} catch (error) {
			console.log(error);
		}
	};
</script>

<div class="absolute top-0 left-0 flex h-dvh w-dvw items-center justify-center">
	<form
		onsubmit={registerChecked ? handleRegister : handleLogin}
		class="card flex w-full max-w-sm flex-col gap-4 p-8"
	>
		<label class="flex items-center gap-2 text-sm text-text-muted">
			new? register →
			<input type="checkbox" bind:checked={registerChecked} class="size-4 accent-accent" />
		</label>
		{#if registerChecked}
			<label class="label">
				Name
				<input type="text" bind:value={name} class="input" />
			</label>
		{:else}
			<label class="label">
				Account Number
				<NumericInput length={16} segments={4} bind:input={accountNumber} class="input" />
			</label>
		{/if}
		<label class="label">
			Passhrase
			<input type="password" bind:value={passphrase} class="input" />
		</label>
		<button type="submit" class="btn btn-primary mt-2">enter mårten</button>
	</form>
</div>
