<script lang="ts">
	import { loadFileUrl, type EncryptedFileRef } from '#lib/client/files.ts';
	import { patientDecrypt } from '#lib/client/crypto.ts';
	import { tintOf } from '#lib/client/tint.ts';
	import type { MaybePendingKey } from '#lib/types.ts';

	interface Props {
		// Encrypted avatar, or null to show the initial of the name
		avatar: EncryptedFileRef | null;
		// Key that wraps the avatar's file key, and encrypts the name
		wrappingKey: MaybePendingKey;
		nameEncrypted?: Uint8Array | null;
		size?: 'sm' | 'md' | 'lg';
	}

	const { avatar, wrappingKey, nameEncrypted = null, size = 'md' }: Props = $props();

	const sizeClass = $derived(
		{ sm: 'size-6 text-[11px]', md: 'size-9 text-sm', lg: 'size-16 text-2xl' }[size]
	);

	const imageUrl = $derived(avatar ? loadFileUrl(avatar, wrappingKey, 'image/webp') : null);
	const name = $derived(nameEncrypted ? patientDecrypt(wrappingKey, nameEncrypted) : Promise.resolve(''));
	const initial = $derived(name.then((text) => text.trim().charAt(0).toUpperCase() || '?'));
	const tint = $derived(name.then(tintOf, () => tintOf('')));
</script>

{#snippet fallback()}
	{#await tint}
		<span class="flex {sizeClass} shrink-0 items-center justify-center rounded-full bg-active" aria-hidden="true"></span>
	{:then tintClass}
		<span
			class="flex {sizeClass} shrink-0 items-center justify-center rounded-full font-semibold {tintClass}"
			aria-hidden="true"
		>
			{#await initial then letter}{letter}{/await}
		</span>
	{/await}
{/snippet}

{#if imageUrl}
	{#await imageUrl}
		{@render fallback()}
	{:then url}
		<img src={url} alt="" class="{sizeClass} shrink-0 rounded-full object-cover" />
	{:catch}
		{@render fallback()}
	{/await}
{:else}
	{@render fallback()}
{/if}
