<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { uploadAvatar } from '#lib/client/files.ts';
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { getAccountAvatar } from '#lib/client/profile.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { ImageUp, Trash2 } from '@lucide/svelte';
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

<section id="profile" class="flex scroll-mt-6 flex-col gap-4 border-t border-line py-7 first:border-t-0 first:pt-0">
	<h2 class="section-title">Profile</h2>
	<div class="flex flex-wrap items-center gap-6">
		<Avatar avatar={getAccountAvatar(account)} wrappingKey={masterKey} nameEncrypted={account.nameEncrypted} size="lg" />
		<div class="flex flex-wrap gap-2">
			<label class={['btn w-fit', busy && 'pointer-events-none opacity-50']}>
				<ImageUp class="size-4 text-muted" /> Change picture
				<input type="file" accept="image/*" class="sr-only" onchange={changeAvatar} disabled={busy} data-testid="avatar-input" />
			</label>
			{#if account.avatarFileId}
				<button class="btn btn-ghost w-fit" onclick={removeAvatar} disabled={busy}>
					<Trash2 class="size-4" /> Remove picture
				</button>
			{/if}
		</div>
	</div>
	{#if mounted}
		<ProfileNameForm {account} />
	{/if}
	<div class="flex max-w-md flex-col gap-0.5 rounded-xl bg-card px-4 py-3">
		<span class="text-xs text-muted">Account number · used to sign in</span>
		<!-- Shown in groups of four, the text content stays the bare digits -->
		<span class="font-mono text-[15px] tracking-wider" data-testid="account-number"
			>{#each account.accountNumber.match(/\d{1,4}/g) ?? [] as group, index (index)}<span class="mr-[0.6ch]">{group}</span
				>{/each}</span
		>
	</div>
</section>
