<script lang="ts">
	import { loadFileUrl, type EncryptedFileRef } from '#lib/client/files.ts';
	import { patientDecrypt } from '#lib/client/crypto.ts';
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
		{ sm: 'size-6 text-xs', md: 'size-9 text-sm', lg: 'size-20 text-2xl' }[size]
	);

	const imageUrl = $derived(avatar ? loadFileUrl(avatar, wrappingKey, 'image/webp') : null);
	const initial = $derived(
		nameEncrypted
			? patientDecrypt(wrappingKey, nameEncrypted).then((name) => name.trim().charAt(0).toUpperCase() || '?')
			: Promise.resolve('?')
	);
</script>

{#snippet fallback()}
	<span
		class="flex {sizeClass} shrink-0 items-center justify-center rounded-full border border-line bg-neutral-900 font-semibold text-accent"
		aria-hidden="true"
	>
		{#await initial then letter}{letter}{/await}
	</span>
{/snippet}

{#if imageUrl}
	{#await imageUrl}
		{@render fallback()}
	{:then url}
		<img src={url} alt="" class="{sizeClass} shrink-0 rounded-full border border-line object-cover" />
	{:catch}
		{@render fallback()}
	{/await}
{:else}
	{@render fallback()}
{/if}
