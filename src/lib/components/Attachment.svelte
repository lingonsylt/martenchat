<script lang="ts">
	import { decryptAttachmentMeta, loadFileUrl } from '#lib/client/files.ts';
	import type { MaybePendingKey } from '#lib/types.ts';
	import { Download, FileText } from '@lucide/svelte';

	interface Props {
		attachment: { fileId: string; keyEncrypted: Uint8Array; metaEncrypted: Uint8Array };
		roomKey: MaybePendingKey;
	}
	const { attachment, roomKey }: Props = $props();

	const ref = $derived({ fileId: attachment.fileId, keyEncrypted: attachment.keyEncrypted as Uint8Array<ArrayBuffer> });
	const meta = $derived(Promise.resolve(roomKey).then((key) => decryptAttachmentMeta(key, attachment)));

	const formatSize = (bytes: number) =>
		bytes < 1024 ? `${bytes} B` : bytes < 1024 ** 2 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;

	const isImage = (type: string) => /^image\/(png|jpe?g|gif|webp|avif|bmp)$/.test(type);
</script>

{#await meta then { name, type, size }}
	{#if isImage(type)}
		{#await loadFileUrl(ref, roomKey, type)}
			<div class="flex h-32 w-48 items-center justify-center rounded-xl bg-card text-xs text-muted">
				Decrypting…
			</div>
		{:then url}
			<!-- Object URL of the decrypted file -->
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<a href={url} target="_blank" rel="noopener" class="block w-fit">
				<img src={url} alt={name} class="max-h-72 max-w-full rounded-xl" />
			</a>
		{:catch}
			<span class="text-xs text-danger">Could not load {name}</span>
		{/await}
	{:else}
		<div class="mt-1 flex w-72 max-w-full items-center gap-3 rounded-xl bg-card px-3 py-2.5">
			<span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-active text-accent" aria-hidden="true">
				<FileText class="size-4" />
			</span>
			<span class="flex min-w-0 flex-1 flex-col leading-tight">
				<span class="truncate text-sm">{name}</span>
				<span class="text-xs text-muted">{formatSize(size)}</span>
			</span>
			{#await loadFileUrl(ref, roomKey, type || undefined)}
				<span class="text-xs text-muted">…</span>
			{:then url}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
				<a href={url} download={name} class="btn-icon" aria-label="Download {name}"><Download class="size-4" /></a>
			{:catch}
				<span class="text-xs text-danger">unavailable</span>
			{/await}
		</div>
	{/if}
{:catch}
	<span class="text-xs text-danger italic">undecryptable attachment</span>
{/await}
