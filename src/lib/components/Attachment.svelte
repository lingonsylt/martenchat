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
			<div class="flex h-32 w-48 items-center justify-center rounded border border-line text-xs text-muted">
				Decrypting…
			</div>
		{:then url}
			<!-- Object URL of the decrypted file -->
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<a href={url} target="_blank" rel="noopener" class="block w-fit">
				<img src={url} alt={name} class="max-h-72 max-w-full rounded border border-line" />
			</a>
		{:catch}
			<span class="text-xs text-danger">Could not load {name}</span>
		{/await}
	{:else}
		<div class="flex w-fit max-w-full items-center gap-2 rounded border border-line px-3 py-2 text-sm">
			<FileText class="size-4 shrink-0 text-accent" />
			<span class="truncate">{name}</span>
			<span class="shrink-0 text-xs text-muted">{formatSize(size)}</span>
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
