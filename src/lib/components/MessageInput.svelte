<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { encryptString } from '#lib/client/crypto.ts';
	import { uploadAttachment } from '#lib/client/files.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { MAX_ATTACHMENTS, MAX_FILE_BYTES, trimToLimit } from '#lib/limits.ts';
	import type { MaybePendingKey } from '#lib/types.ts';
	import { Paperclip, SendHorizontal, X } from '@lucide/svelte';
	import type { Message } from '#lib/types.ts';
	import ReplyPreview from './ReplyPreview.svelte';
	import type { UUID } from 'crypto';
	import { getTopicMessages, sendMessage, sendTyping } from '../../routes/api/messages.remote';
	import LimitedInput from './LimitedInput.svelte';

	interface Props {
		key: MaybePendingKey;
		topicId: UUID;
		replyTo?: Message | null;
		onCancelReply?: () => void;
	}
	const { topicId, key, replyTo, onCancelReply }: Props = $props();

	let input = $state('');
	let files = $state<File[]>([]);
	let sending = $state(false);

	// Typing notices, at most one every few seconds (see TypingIndicator)
	const TYPING_THROTTLE_MS = 3000;
	let lastTypingAt = 0;
	$effect(() => {
		if (!input) return;
		const now = Date.now();
		if (now - lastTypingAt < TYPING_THROTTLE_MS) return;
		lastTypingAt = now;
		sendTyping(topicId).catch(() => {});
	});

	const addFiles = (e: Event & { currentTarget: HTMLInputElement }) => {
		const picked = [...(e.currentTarget.files ?? [])];
		e.currentTarget.value = '';
		const tooLarge = picked.find((file) => file.size > MAX_FILE_BYTES);
		if (tooLarge) {
			attempt(() => Promise.reject(new Error(`${tooLarge.name} is too large (max 10 MB)`)));
			return;
		}
		files = [...files, ...picked].slice(0, MAX_ATTACHMENTS);
	};

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		const trimmed = trimToLimit('message', input).trim();
		if ((!trimmed && files.length === 0) || sending) return;

		sending = true;
		await attempt(async () => {
			const roomKey = await key;
			const attachments = [];
			for (const file of files) attachments.push(await uploadAttachment(file, roomKey));

			const contentEncrypted = await encryptString(roomKey, trimmed);
			const replyToId = replyTo?.id;
			await thenRefresh(sendMessage({ topicId, contentEncrypted, replyToId, attachments }), getTopicMessages({ topicId }));
			input = '';
			files = [];
			lastTypingAt = 0;
			onCancelReply?.();
		});
		sending = false;
	};
</script>

<form class="flex flex-col gap-2 border-t border-line p-3" onsubmit={handleSubmit}>
	{#if replyTo}
		<div class="flex items-center gap-2 rounded border border-line px-2 py-1" data-testid="replying-to">
			<span class="shrink-0 text-xs text-muted">Replying to</span>
			<span class="min-w-0 flex-1"><ReplyPreview message={replyTo} {key} /></span>
			<button type="button" class="btn-icon -my-1" aria-label="Cancel reply" onclick={onCancelReply}>
				<X class="size-3" />
			</button>
		</div>
	{/if}
	{#if files.length > 0}
		<ul class="flex flex-wrap gap-2">
			{#each files as file, index (index)}
				<li class="flex items-center gap-1 rounded border border-line px-2 py-1 text-xs">
					<Paperclip class="size-3 text-accent" />
					<span class="max-w-40 truncate">{file.name}</span>
					<button
						type="button"
						class="btn-icon -my-1"
						aria-label="Remove {file.name}"
						onclick={() => (files = files.filter((_, i) => i !== index))}
					>
						<X class="size-3" />
					</button>
				</li>
			{/each}
		</ul>
	{/if}
	<div class="flex gap-2">
		<label class="btn cursor-pointer" title="Attach files" aria-label="Attach files">
			<Paperclip class="size-4 text-accent" />
			<input type="file" multiple class="sr-only" onchange={addFiles} data-testid="attachment-input" />
		</label>
		<LimitedInput class="min-w-0 flex-1" placeholder="Send an encrypted message" bind:input kind="message" />
		<button class="btn btn-accent" disabled={sending} aria-label="Send">
			<SendHorizontal class="size-4" />
		</button>
	</div>
</form>
