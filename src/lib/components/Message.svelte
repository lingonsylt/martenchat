<script lang="ts">
	import { checkMessage } from '#lib/client/contract.ts';
	import { indexMessage } from '#lib/client/search-index.ts';
	import { getMember } from '#lib/client/state.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { VIOLATIONS } from '#lib/contract.ts';
	import { CHAR_LIMITS, trimToLimit } from '#lib/limits.ts';
	import type { MaybePendingKey, Message } from '#lib/types.ts';
	import { page } from '$app/state';
	import { Crown, Flag, Pencil, Reply, Trash2 } from '@lucide/svelte';
	import Attachment from './Attachment.svelte';
	import Avatar from './Avatar.svelte';
	import Cryptext from './Cryptext.svelte';
	import ReplyPreview from './ReplyPreview.svelte';

	interface Props {
		message: Message;
		key: MaybePendingKey;
		roomId: string;
		topicId: string;
		mine: boolean;
		// The message this one replies to: undefined when it is no reply, null when not loaded
		replyTo?: Message | null;
		// Follows a message by the same author: no avatar and name
		compact?: boolean;
		onReply: (message: Message) => void;
		onDelete: (id: string) => Promise<unknown>;
		onEdit: (id: string, text: string) => Promise<unknown>;
	}

	const { message, key, roomId, topicId, mine, replyTo, compact = false, onReply, onDelete, onEdit }: Props = $props();

	// authorId is null when the author's account has been deleted
	const author = $derived(message.authorId ? getMember(message.authorId) : undefined);

	const time = $derived(new Date(String(message.createdAt)));

	// Decrypts the content and checks it against the room's rules (reporting violations)
	// (dependencies are read up front: reads inside the promise callback would not be tracked)
	const checked = $derived.by(() => {
		const current = message;
		const isMine = mine;
		return Promise.resolve(key).then((roomKey) => checkMessage(roomKey, current, isMine));
	});

	$effect(() => {
		checked.then(({ text }) =>
			indexMessage({ id: message.id, roomId, topicId, text: text ?? '', createdAt: time.getTime() })
		);
	});

	// Linked from the search
	const highlighted = $derived(page.url.hash === `#message-${message.id}`);

	let editing = $state(false);
	let draft = $state('');
	let saving = $state(false);

	const startEditing = async () => {
		draft = (await checked).text ?? '';
		editing = true;
	};

	const saveEdit = async () => {
		const text = trimToLimit('message', draft).trim();
		if (!text) return;
		saving = true;
		const done = await attempt(async () => {
			await onEdit(message.id, text);
			return true;
		});
		saving = false;
		if (done) editing = false;
	};

	const onEditKeydown = (e: KeyboardEvent) => {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			saveEdit();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			editing = false;
		}
	};

	const remove = () => {
		if (confirm('Delete this message?')) attempt(() => onDelete(message.id));
	};
</script>

<article
	id="message-{message.id}"
	class={[
		'group relative flex scroll-mt-16 gap-3 px-4 transition-colors hover:bg-hover md:px-6',
		compact ? 'py-0.5' : 'pt-2.5 pb-0.5',
		highlighted && 'bg-active ring-1 ring-accent ring-inset'
	]}
	data-testid="message"
>
	{#if compact}
		<time
			class="flex w-9 shrink-0 justify-end pt-1 text-[10px] whitespace-nowrap text-muted opacity-0 group-hover:opacity-100"
			datetime={time.toISOString()}
			title={time.toLocaleString()}
		>
			{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
		</time>
	{:else}
		<Avatar avatar={author?.avatar ?? null} wrappingKey={key} nameEncrypted={author?.nameEncrypted ?? null} />
	{/if}
	<div class="flex min-w-0 flex-1 flex-col gap-0.5">
		{#if !editing}
			<span
				class="absolute -top-3.5 right-4 z-10 flex gap-0.5 rounded-lg border border-line bg-card p-0.5 opacity-0 shadow-sm group-hover:opacity-100 focus-within:opacity-100 md:right-6"
			>
				<button class="btn-icon" aria-label="Reply" onclick={() => onReply(message)}>
					<Reply class="size-3.5" />
				</button>
				{#if mine}
					{#if message.contentEncrypted.length > 28}
						<button class="btn-icon" aria-label="Edit message" onclick={startEditing}>
							<Pencil class="size-3.5" />
						</button>
					{/if}
					<button class="btn-icon hover:text-danger" aria-label="Delete message" onclick={remove}>
						<Trash2 class="size-3.5" />
					</button>
				{/if}
			</span>
		{/if}
		{#if !compact}
			<div class="flex items-baseline gap-2 text-sm">
				{#if author}
					<span class={['font-semibold', mine ? 'text-accent' : 'text-fg']}>
						<Cryptext encr={author.nameEncrypted} {key} kind="name" />
					</span>
					{#if author.isOwner}<Crown class="size-3 self-center text-warn" aria-label="Owner" />{/if}
				{:else}
					<span class="font-semibold text-muted italic">deleted user</span>
				{/if}
				<time class="text-[11px] text-muted" datetime={time.toISOString()} title={time.toLocaleString()}>
					{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
				</time>
				{#if message.edited}<span class="text-[11px] text-muted">(edited)</span>{/if}
			</div>
			<!-- Replies are never compact (see the topic page) -->
			{#if replyTo !== undefined}
				{#if replyTo}
					<a href="#message-{replyTo.id}" class="my-0.5 min-w-0 hover:opacity-80" data-testid="reply-to">
						<ReplyPreview message={replyTo} {key} />
					</a>
				{:else}
					<span class="my-0.5" data-testid="reply-to"><ReplyPreview message={null} {key} /></span>
				{/if}
			{/if}
		{/if}
		{#if editing}
			<div class="flex flex-col gap-1">
				<!-- svelte-ignore a11y_autofocus -->
				<textarea
					class="min-h-16 w-full resize-y"
					bind:value={draft}
					maxlength={CHAR_LIMITS.message}
					onkeydown={onEditKeydown}
					disabled={saving}
					aria-label="Edit message"
					autofocus
				></textarea>
				<p class="text-xs text-muted">Enter to save · Shift+Enter for a new line · Escape to cancel</p>
			</div>
		{:else if message.contentEncrypted.length > 28}
			<p class="leading-relaxed break-words whitespace-pre-wrap text-fg2" data-testid="message-content">
				{#await checked}
					<span class="text-faint">…</span>
				{:then { text }}
					{#if text !== null}
						<span>{trimToLimit('message', text)}</span>
						{#if compact && message.edited}<span class="text-xs text-muted"> (edited)</span>{/if}
					{:else}
						<span class="text-danger italic" title="This text could not be decrypted">undecryptable</span>
					{/if}
				{/await}
			</p>
		{/if}
		{#await checked then { violation }}
			{#if violation && !mine && message.authorId}
				<p class="flex items-center gap-1 text-xs text-danger" data-testid="violation">
					<Flag class="size-3" />
					{VIOLATIONS[violation]}. Reported automatically
				</p>
			{/if}
		{/await}
		{#each message.attachments as attachment (attachment.id)}
			<Attachment {attachment} roomKey={key} />
		{/each}
	</div>
</article>
