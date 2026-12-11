<script lang="ts">
	import { getMember } from '#lib/client/state.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import type { MaybePendingKey, Message } from '#lib/types.ts';
	import { Crown, Trash2 } from '@lucide/svelte';
	import Attachment from './Attachment.svelte';
	import Avatar from './Avatar.svelte';
	import Cryptext from './Cryptext.svelte';

	interface Props {
		message: Message;
		key: MaybePendingKey;
		mine: boolean;
		onDelete: (id: string) => Promise<unknown>;
	}

	const { message, key, mine, onDelete }: Props = $props();

	// authorId is null when the author's account has been deleted
	const author = $derived(message.authorId ? getMember(message.authorId) : undefined);

	const time = $derived(new Date(String(message.createdAt)));

	const remove = () => {
		if (confirm('Delete this message?')) attempt(() => onDelete(message.id));
	};
</script>

<article class="group flex gap-3 px-4 py-2 hover:bg-neutral-950" data-testid="message">
	<Avatar avatar={author?.avatar ?? null} wrappingKey={key} nameEncrypted={author?.nameEncrypted ?? null} />
	<div class="flex min-w-0 flex-1 flex-col gap-1">
		<div class="flex items-baseline gap-2 text-sm">
			{#if author}
				<span class={['font-semibold', mine ? 'text-accent' : 'text-white']}>
					<Cryptext encr={author.nameEncrypted} {key} kind="name" />
				</span>
				{#if author.isOwner}<Crown class="size-3 self-center text-warn" aria-label="Owner" />{/if}
			{:else}
				<span class="font-semibold text-muted italic">deleted user</span>
			{/if}
			<time class="text-xs text-muted" datetime={time.toISOString()} title={time.toLocaleString()}>
				{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
			</time>
			{#if message.edited}<span class="text-xs text-muted">(edited)</span>{/if}
			{#if mine}
				<button
					class="btn-icon ml-auto opacity-0 group-hover:opacity-100 focus:opacity-100"
					aria-label="Delete message"
					onclick={remove}
				>
					<Trash2 class="size-3.5 text-danger" />
				</button>
			{/if}
		</div>
		{#if message.contentEncrypted.length > 28}
			<p class="break-words whitespace-pre-wrap" data-testid="message-content">
				<Cryptext encr={message.contentEncrypted} {key} kind="message" />
			</p>
		{/if}
		{#each message.attachments as attachment (attachment.id)}
			<Attachment {attachment} roomKey={key} />
		{/each}
	</div>
</article>
