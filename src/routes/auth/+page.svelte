<script lang="ts">
	import {
		deriveAuthKey,
		deriveEncryptionKey,
		encryptString,
		passphraseToKey
	} from '#lib/client/crypto.ts';
	import { secrets } from '#lib/client/secrets.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { login, register } from './remote';

	const ZEROS = '0000 0000 0000 0000';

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
			if (ok) {
				console.log('auth success');
				secrets.masterKey = await deriveEncryptionKey(baseKey);
				await goto(resolve('/(main)'));
			} else {
				console.log('auth failed');
			}
		} catch (error) {
			console.log(error);
		}
	};
	const handleRegister = async (e: SubmitEvent) => {
		e.preventDefault();
		const baseKey = await passphraseToKey(passphrase);
		const authKey = await deriveAuthKey(baseKey);
		const masterKey = await deriveEncryptionKey(baseKey);
		const nameEncrypted = await encryptString(masterKey, name);
		try {
			const { ok, accountNumber } = await register({ nameEncrypted, authKey });
			if (ok) {
				console.log('auth success', accountNumber!);
				secrets.masterKey = masterKey;
				await goto(resolve('/(main)'));
			} else {
				console.log('auth failed');
			}
		} catch (error) {
			console.log(error);
		}
	};
</script>

<div class="absolute top-0 left-0 flex h-dvh w-dvw items-center justify-center">
	<form onsubmit={registerChecked ? handleRegister : handleLogin} class="flex flex-col">
		<label>
			new? register →
			<input type="checkbox" bind:checked={registerChecked} />
		</label>
		{#if registerChecked}
			<label>
				Account Number
				<input
					disabled={registerChecked}
					inputmode="numeric"
					autocomplete="off"
					maxlength={19}
					placeholder={ZEROS}
					bind:value={accountNumber}
				/>
			</label>
		{:else}
			<label>
				Name
				<input type="text" bind:value={name} />
			</label>
		{/if}
		<label>
			Passhrase
			<input type="password" bind:value={passphrase} />
		</label>
		<button type="submit">enter mårten</button>
	</form>
</div>
