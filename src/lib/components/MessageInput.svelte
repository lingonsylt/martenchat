<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { encryptString } from '#lib/client/crypto.ts';
	import { uploadAttachment } from '#lib/client/files.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';
	import { MAX_ATTACHMENTS, MAX_FILE_BYTES, trimToLimit } from '#lib/limits.ts';
	import type { MaybePendingKey } from '#lib/types.ts';
	import { Paperclip, SendHorizontal, X } from '@lucide/svelte';
	import type { Message } from '#lib/types.ts';
	import ReplyPreview from './ReplyPreview.svelte';
	import type { UUID } from 'crypto';
	import { getTopicMessages, sendMessage, sendTyping } from '../../routes/api/messages.remote';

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

	// Keep within the character limit while typing
	$effect(() => {
		if (input.length > 0) input = trimToLimit('message', input);
	});

	const addFiles = (picked: File[]) => {
		const tooLarge = picked.find((file) => file.size > MAX_FILE_BYTES);
		if (tooLarge) {
			toast(`${tooLarge.name} is too large (max 10 MB)`, 'error');
			return;
		}
		if (files.length + picked.length > MAX_ATTACHMENTS) toast(`At most ${MAX_ATTACHMENTS} attachments per message`, 'error');
		files = [...files, ...picked].slice(0, MAX_ATTACHMENTS);
	};

	const pickFiles = (e: Event & { currentTarget: HTMLInputElement }) => {
		addFiles([...(e.currentTarget.files ?? [])]);
		e.currentTarget.value = '';
	};

	// Pasted images and files become attachments
	const onPaste = (e: ClipboardEvent) => {
		const pasted = [...(e.clipboardData?.files ?? [])];
		if (pasted.length === 0) return;
		e.preventDefault();
		addFiles(pasted);
	};

	let form = $state<HTMLFormElement>();
	let textarea = $state<HTMLTextAreaElement>();

	// Typing anywhere on the page, outside other fields and dialogs, goes to the message input
	const onWindowKeydown = (e: KeyboardEvent) => {
		if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
		if (e.key.length !== 1 || !textarea || document.activeElement === textarea) return;
		const target = e.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, button, a, [contenteditable], [role="dialog"]')) return;
		if (document.querySelector('[role="dialog"]')) return;
		textarea.focus();
	};

	// Enter sends, Shift+Enter starts a new line
	const onKeydown = (e: KeyboardEvent) => {
		if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
			e.preventDefault();
			form?.requestSubmit();
		} else if (e.key === 'Escape' && replyTo) {
			onCancelReply?.();
		}
	};

	// Files dropped anywhere on the form become attachments
	let dragging = $state(false);
	const onDrop = (e: DragEvent) => {
		e.preventDefault();
		dragging = false;
		addFiles([...(e.dataTransfer?.files ?? [])]);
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

<svelte:window onkeydown={onWindowKeydown} />

<form
	bind:this={form}
	class="px-3 pb-3 md:px-5 md:pb-5"
	onsubmit={handleSubmit}
	ondragover={(e) => {
		if (e.dataTransfer?.types.includes('Files')) {
			e.preventDefault();
			dragging = true;
		}
	}}
	ondragleave={() => (dragging = false)}
	ondrop={onDrop}
>
	<div
		class={[
			'flex flex-col gap-2 rounded-xl border bg-card p-1.5 transition-colors focus-within:border-accent',
			dragging ? 'border-accent' : 'border-field-line'
		]}
	>
		{#if replyTo}
			<div class="mx-1 mt-1 flex items-center gap-2 rounded-lg bg-active px-2.5 py-1.5" data-testid="replying-to">
				<span class="shrink-0 text-xs text-muted">Replying to</span>
				<span class="min-w-0 flex-1"><ReplyPreview message={replyTo} {key} /></span>
				<button type="button" class="btn-icon -my-1" aria-label="Cancel reply" onclick={onCancelReply}>
					<X class="size-3.5" />
				</button>
			</div>
		{/if}
		{#if files.length > 0}
			<ul class="mx-1 mt-1 flex flex-wrap gap-2">
				{#each files as file, index (index)}
					<li class="flex items-center gap-1.5 rounded-lg bg-active py-1 pr-1 pl-2.5 text-xs">
						<Paperclip class="size-3 text-muted" />
						<span class="max-w-40 truncate">{file.name}</span>
						<button
							type="button"
							class="btn-icon"
							aria-label="Remove {file.name}"
							onclick={() => (files = files.filter((_, i) => i !== index))}
						>
							<X class="size-3" />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
		<div class="flex items-end gap-1">
			<label class="btn-icon size-9 shrink-0 cursor-pointer" title="Attach files" aria-label="Attach files">
				<Paperclip class="size-[18px]" />
				<input type="file" multiple class="sr-only" onchange={pickFiles} data-testid="attachment-input" />
			</label>
			<textarea
				class="field-sizing-content max-h-48 min-h-9 min-w-0 flex-1 resize-none border-0 bg-transparent px-1 py-2 leading-5 focus:ring-0"
				rows="1"
				placeholder="Send an encrypted message"
				aria-label="Message"
				bind:this={textarea}
				bind:value={input}
				onkeydown={onKeydown}
				onpaste={onPaste}
			></textarea>
			<button
				class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-on-accent transition-colors hover:bg-accent-strong"
				disabled={sending}
				aria-label="Send"
			>
				<SendHorizontal class="size-4" />
			</button>
		</div>
	</div>
</form>
