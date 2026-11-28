<script lang="ts">
	import { deriveAuthKey, deriveMasterKey, passphraseToKey } from '#lib/client/crypto.ts';
	import { setMasterKey } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { validateAuthKey } from '../../../routes/api/auth.remote';

	let passphrase = $state('');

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
			setMasterKey(await deriveMasterKey(baseKey));
			closeModal();
		} catch (error) {
			console.log(error);
		}
	};
</script>

<form onsubmit={handleSubmit}>
	<label>
		Re-enter your passphrase to decrypt
		<!-- svelte-ignore a11y_autofocus -->
		<input type="password" autofocus bind:value={passphrase} />
	</label>
</form>
