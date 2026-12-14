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
	import NumericInput from '#lib/components/NumericInput.svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { CircleAlert, Lock } from '@lucide/svelte';
	import { login, register } from '../api/auth.remote';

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
		const { ok } = await login({ accountNumber, authKey });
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

<div class="flex min-h-dvh flex-col items-center justify-center gap-6 bg-rail p-4">
	<p class="flex items-center gap-2.5 text-[22px] font-semibold tracking-tight">
		<span class="flex size-9 items-center justify-center rounded-xl bg-accent text-lg font-bold text-on-accent" aria-hidden="true"
			>m</span
		>
		mårtenchat
	</p>
	<div class="w-full max-w-sm rounded-2xl border border-line bg-card p-2">
		<div class="grid grid-cols-2 gap-1 rounded-xl bg-rail p-1 text-sm" role="tablist">
			<button
				role="tab"
				aria-selected={mode === 'login'}
				class={['rounded-lg py-2 transition-colors', mode === 'login' ? 'bg-card font-medium shadow-sm' : 'text-muted hover:text-fg']}
				onclick={() => switchMode('login')}>Sign in</button
			>
			<button
				role="tab"
				aria-selected={mode === 'register'}
				class={['rounded-lg py-2 transition-colors', mode === 'register' ? 'bg-card font-medium shadow-sm' : 'text-muted hover:text-fg']}
				onclick={() => switchMode('register')}>Create account</button
			>
		</div>
		<form onsubmit={handleSubmit} class="flex flex-col gap-4 px-4 pt-5 pb-4">
			{#if mode === 'register'}
				<label class="flex flex-col gap-1.5 text-sm font-medium">
					Name
					<LimitedInput bind:input={name} kind="name" required autocomplete="off" class="h-11 font-normal" />
				</label>
			{:else}
				<label class="flex flex-col gap-1.5 text-sm font-medium">
					Account number
					<NumericInput
						length={16}
						segments={4}
						autocomplete="username"
						required
						class="h-11 font-mono text-[15px] font-normal tracking-wider"
						bind:input={accountNumber}
					/>
				</label>
			{/if}
			<label class="flex flex-col gap-1.5 text-sm font-medium">
				Passphrase
				<input
					type="password"
					required
					class="h-11 font-normal"
					autocomplete={mode === 'register' ? 'new-password' : 'current-password'}
					bind:value={passphrase}
				/>
			</label>
			{#if mode === 'register'}
				<label class="flex flex-col gap-1.5 text-sm font-medium">
					Repeat passphrase
					<input type="password" required class="h-11 font-normal" autocomplete="new-password" bind:value={passphraseRepeat} />
				</label>
				<p class="text-xs text-muted">Your passphrase cannot be recovered if you forget it.</p>
			{/if}
			{#if error}
				<p class="flex items-start gap-2 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
					<CircleAlert class="mt-0.5 size-4 shrink-0" />
					{error}
				</p>
			{/if}
			<button type="submit" class="btn btn-accent h-11 text-[15px]" disabled={submitting}>
				{#if submitting}Working…{:else if mode === 'register'}Create account{:else}Enter mårtenchat{/if}
			</button>
		</form>
	</div>
	<p class="flex items-center gap-1.5 text-xs text-muted">
		<Lock class="size-3 text-accent" /> Your passphrase never leaves this device
	</p>
</div>
