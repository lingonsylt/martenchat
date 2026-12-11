<script lang="ts">
	import { deriveAuthKey, deriveMasterKey, passphraseToKey } from '#lib/client/crypto.ts';
	import { setMasterKey } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { errorMessage } from '#lib/client/toast.svelte.ts';
	import { KeyRound } from '@lucide/svelte';
	import { validateAuthKey } from '../../../routes/api/auth.remote';
	import { deleteThisSession } from '../../../routes/api/auth.remote';

	let passphrase = $state('');
	let error = $state('');
	let submitting = $state(false);

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		error = '';
		submitting = true;
		try {
			const baseKey = await passphraseToKey(passphrase);
			const authKey = await deriveAuthKey(baseKey);
			if (!(await validateAuthKey(authKey))) {
				passphrase = '';
				error = 'Wrong passphrase';
			} else {
				setMasterKey(await deriveMasterKey(baseKey));
				closeModal();
			}
		} catch (err) {
			error = errorMessage(err);
		}
		submitting = false;
	};
</script>

<form onsubmit={handleSubmit} class="flex flex-col gap-4">
	<h2 class="flex items-center gap-2 text-lg"><KeyRound class="size-5 text-accent" /> Unlock</h2>
	<p class="text-sm text-muted">Your keys are only kept in memory. Enter your passphrase to decrypt your chats.</p>
	<label class="flex flex-col gap-1 text-sm">
		Passphrase
		<!-- svelte-ignore a11y_autofocus -->
		<input type="password" autofocus required bind:value={passphrase} autocomplete="current-password" />
	</label>
	{#if error}
		<p class="text-sm text-danger" role="alert">{error}</p>
	{/if}
	<button class="btn btn-accent" disabled={submitting}>{submitting ? 'Unlocking…' : 'Unlock'}</button>
</form>
<form {...deleteThisSession.for('reauth')} class="mt-3 text-center">
	<button class="text-xs text-muted underline hover:text-white">Sign out instead</button>
</form>
