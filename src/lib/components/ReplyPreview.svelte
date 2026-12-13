<script lang="ts">
	// One line quoting the message being replied to
	import { getMember } from '#lib/client/state.svelte.ts';
	import type { MaybePendingKey, Message } from '#lib/types.ts';
	import Cryptext from './Cryptext.svelte';

	interface Props {
		// null when the message is not loaded (or was deleted)
		message: Message | null;
		key: MaybePendingKey;
	}
	const { message, key }: Props = $props();

	const author = $derived(message?.authorId ? getMember(message.authorId) : undefined);
</script>

<span class="flex min-w-0 items-center gap-1.5 border-l-2 border-line pl-2.5 text-[13px] text-muted">
	{#if message}
		<span class="shrink-0 font-medium text-fg2">
			{#if author}<Cryptext encr={author.nameEncrypted} {key} kind="name" />{:else}deleted user{/if}
		</span>
		<span class="truncate">
			{#if message.contentEncrypted.length > 28}
				<Cryptext encr={message.contentEncrypted} {key} kind="message" />
			{:else}
				<span class="italic">attachment</span>
			{/if}
		</span>
	{:else}
		<span class="italic">an older or deleted message</span>
	{/if}
</span>
