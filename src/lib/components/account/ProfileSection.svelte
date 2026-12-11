<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { uploadAvatar } from '#lib/client/files.ts';
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { getAccountAvatar } from '#lib/client/profile.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { ImageUp, Trash2, UserRound } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import ProfileNameForm from './ProfileNameForm.svelte';
	import { getAccountData, updateProfile } from '../../../routes/api/account.remote';
	import Avatar from '../Avatar.svelte';

	const account = $derived(await getAccountData());
	const masterKey = getMasterKey();

	// The name form needs the master key, which only exists in the browser
	let mounted = $state(false);
	onMount(() => (mounted = true));

	let busy = $state(false);

	const changeAvatar = async (e: Event & { currentTarget: HTMLInputElement }) => {
		const file = e.currentTarget.files?.[0];
		e.currentTarget.value = '';
		if (!file) return;
		busy = true;
		await attempt(async () => {
			const avatar = await uploadAvatar(file, await masterKey);
			await thenRefresh(updateProfile({ avatar }), getAccountData());
		}, 'Profile picture updated');
		busy = false;
	};

	const removeAvatar = async () => {
		busy = true;
		await attempt(() => thenRefresh(updateProfile({ avatar: null }), getAccountData()), 'Profile picture removed');
		busy = false;
	};
</script>

<section class="flex flex-col gap-4 border-b border-line p-6">
	<h2 class="section-title"><UserRound class="size-4 text-accent" /> Profile</h2>
	<div class="flex flex-wrap items-center gap-6">
		<Avatar avatar={getAccountAvatar(account)} wrappingKey={masterKey} nameEncrypted={account.nameEncrypted} size="lg" />
		<div class="flex flex-col gap-2">
			<label class={['btn w-fit', busy && 'pointer-events-none opacity-50']}>
				<ImageUp class="size-4 text-accent" /> Change picture
				<input type="file" accept="image/*" class="sr-only" onchange={changeAvatar} disabled={busy} data-testid="avatar-input" />
			</label>
			{#if account.avatarFileId}
				<button class="btn w-fit" onclick={removeAvatar} disabled={busy}>
					<Trash2 class="size-4 text-danger" /> Remove picture
				</button>
			{/if}
		</div>
	</div>
	{#if mounted}
		<ProfileNameForm {account} />
	{/if}
	<p class="text-sm text-muted">
		Account number <span class="font-mono text-white" data-testid="account-number">{account.accountNumber}</span>.
		You need it and your passphrase to sign in.
	</p>
</section>
