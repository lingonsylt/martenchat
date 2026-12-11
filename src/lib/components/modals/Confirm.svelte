<script lang="ts">
	import { closeModal } from '#lib/client/modal.svelte.ts';

	interface Props {
		title: string;
		description?: string;
		confirmText?: string;
		onConfirm: () => void;
		onCancel?: () => void;
	}

	const { title, description, confirmText, onConfirm, onCancel }: Props = $props();
</script>

<form onsubmit={onConfirm} class="flex flex-col gap-4">
	<h2 class="modal-title">{title}</h2>
	<p class="text-sm text-text-muted">{description}</p>
	<div class="flex justify-end gap-2">
		<button
			type="button"
			onclick={() => {
				onCancel?.();
				closeModal();
			}}
			class="btn btn-ghost">Cancel</button
		>
		<button type="submit" class="btn btn-primary">{confirmText ?? 'Confirm'}</button>
	</div>
</form>
