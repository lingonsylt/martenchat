<script lang="ts">
	import {
		deriveAuthKey,
		deriveMasterKey,
		encryptString,
		passphraseToKey
	} from '#lib/client/crypto.ts';
	import { setMasterKey } from '#lib/client/keys.svelte.ts';
	import { errorMessage } from '#lib/client/toast.svelte.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import LimitedInput from '#lib/components/LimitedInput.svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { CircleAlert } from '@lucide/svelte';
	import { login, register } from '../api/auth.remote';

	const ZEROS = '0000 0000 0000 0000';
	const MIN_PASSPHRASE_LENGTH = 8;

	let mode = $state<'login' | 'register'>('login');

	let name = $state('');
	let accountNumber = $state('');
	let passphrase = $state('');
	let passphraseRepeat = $state('');

	let error = $state('');
	let submitting = $state(false);

	const handleLogin = async () => {
		const baseKey = await passphraseToKey(passphrase);
		const authKey = await deriveAuthKey(baseKey);
		const { ok } = await login({ accountNumber: accountNumber.replace(/\D/g, ''), authKey });
		if (!ok) throw new Error('Sign in failed');

		setMasterKey(await deriveMasterKey(baseKey));
		await goto(resolve('/(main)'));
	};

	const handleRegister = async () => {
		const trimmedName = trimToLimit('name', name.trim());
		if (!trimmedName) throw new Error('Please enter a name');
		if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
			throw new Error(`Your passphrase needs at least ${MIN_PASSPHRASE_LENGTH} characters`);
		}
		if (passphrase !== passphraseRepeat) throw new Error('The passphrases do not match');

		const baseKey = await passphraseToKey(passphrase);
		const authKey = await deriveAuthKey(baseKey);
		const masterKey = await deriveMasterKey(baseKey);
		const nameEncrypted = await encryptString(masterKey, trimmedName);

		const result = await register({ nameEncrypted, authKey });
		if (!result.ok) throw new Error(result.error ?? 'Registration failed');

		setMasterKey(masterKey);
		await goto(resolve('/(main)/account'));
	};

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		error = '';
		submitting = true;
		try {
			await (mode === 'register' ? handleRegister() : handleLogin());
		} catch (err) {
			error = errorMessage(err);
		}
		submitting = false;
	};

	const switchMode = (next: typeof mode) => {
		mode = next;
		error = '';
	};
</script>

<svelte:head><title>Sign in · mårtenchat</title></svelte:head>

<div class="flex min-h-dvh items-center justify-center p-4">
	<div class="w-full max-w-sm">
		<p class="mb-6 text-center text-3xl font-bold">mårten<span class="text-accent">chat</span></p>
		<div class="rounded-lg border border-neutral-500">
			<div class="grid grid-cols-2 border-b border-neutral-500 text-sm" role="tablist">
				<button
					role="tab"
					aria-selected={mode === 'login'}
					class={['py-2', mode === 'login' ? 'text-accent' : 'text-muted hover:text-white']}
					onclick={() => switchMode('login')}>Sign in</button
				>
				<button
					role="tab"
					aria-selected={mode === 'register'}
					class={['border-l border-neutral-500 py-2', mode === 'register' ? 'text-accent' : 'text-muted hover:text-white']}
					onclick={() => switchMode('register')}>Create account</button
				>
			</div>
			<form onsubmit={handleSubmit} class="flex flex-col gap-4 p-6">
				{#if mode === 'register'}
					<label class="flex flex-col gap-1 text-sm">
						Name
						<LimitedInput bind:input={name} kind="name" required autocomplete="off" />
					</label>
				{:else}
					<label class="flex flex-col gap-1 text-sm">
						Account number
						<input
							inputmode="numeric"
							autocomplete="username"
							maxlength={19}
							placeholder={ZEROS}
							required
							class="font-mono"
							bind:value={accountNumber}
						/>
					</label>
				{/if}
				<label class="flex flex-col gap-1 text-sm">
					Passphrase
					<input
						type="password"
						required
						autocomplete={mode === 'register' ? 'new-password' : 'current-password'}
						bind:value={passphrase}
					/>
				</label>
				{#if mode === 'register'}
					<label class="flex flex-col gap-1 text-sm">
						Repeat passphrase
						<input type="password" required autocomplete="new-password" bind:value={passphraseRepeat} />
					</label>
					<p class="text-xs text-muted">
						Your passphrase encrypts everything and cannot be recovered. You get an account number to sign in
						with.
					</p>
				{/if}
				{#if error}
					<p class="flex items-start gap-2 text-sm text-danger" role="alert">
						<CircleAlert class="mt-0.5 size-4 shrink-0" />
						{error}
					</p>
				{/if}
				<button type="submit" class="btn btn-accent" disabled={submitting}>
					{#if submitting}Working…{:else if mode === 'register'}Create account{:else}Enter mårten{/if}
				</button>
			</form>
		</div>
	</div>
</div>
