<script lang="ts">
	import { deriveAuthKey, passphraseToKey } from '#lib/client/crypto.ts';
	import { clearKeys } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { deleteUser } from '../../../routes/api/auth.remote';

	let passphrase = $state('');
	let submitting = $state(false);

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		submitting = true;
		const done = await attempt(async () => {
			const authKey = await deriveAuthKey(await passphraseToKey(passphrase));
			await deleteUser(authKey);
			return true;
		});
		submitting = false;
		if (done) {
			clearKeys();
			closeModal();
			await goto(resolve('/auth'));
		}
	};
</script>

<form class="flex flex-col gap-4" onsubmit={handleSubmit}>
	<h2 class="text-lg text-danger">Delete account</h2>
	<p class="text-sm text-muted">
		Your memberships are removed. Messages you sent stay in their rooms, shown as from a deleted user. This cannot
		be undone.
	</p>
	<label class="flex flex-col gap-1 text-sm">
		Passphrase
		<!-- svelte-ignore a11y_autofocus -->
		<input type="password" bind:value={passphrase} required autofocus />
	</label>
	<button class="btn btn-danger" disabled={submitting}>Delete my account</button>
</form>
