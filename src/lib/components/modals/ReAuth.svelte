<script lang="ts">
	import { deriveAuthKey, deriveMasterKey, passphraseToKey } from '#lib/client/crypto.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { onMount } from 'svelte';
	import { validateAuthKey } from '../../../routes/api/auth.remote';

	let passphrase = $state('');

	let inputElement: HTMLInputElement;

	onMount(() => inputElement.focus());

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		const baseKey = await passphraseToKey(passphrase);
		const authKey = await deriveAuthKey(baseKey);
		try {
			const isValid = await validateAuthKey(authKey);
			if (!isValid) {
				passphrase = '';
				console.log('invalid passphrase');
				return;
			}
			console.log('re-auth success');
			keys.setMaster(await deriveMasterKey(baseKey));
			closeModal();
		} catch (error) {
			console.log(error);
		}
	};
</script>

<form onsubmit={handleSubmit} class="flex flex-col gap-4">
	<label class="label">
		Re-enter your passphrase to decrypt
		<input type="password" bind:this={inputElement} bind:value={passphrase} class="input" />
	</label>
	<button type="submit" class="btn btn-primary">Unlock</button>
</form>
