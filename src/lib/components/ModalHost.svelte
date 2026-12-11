<script lang="ts">
	import { closeModal, getModal } from '#lib/client/modal.svelte.ts';
	import { X } from '@lucide/svelte';

	const modal = $derived(getModal());
</script>

<svelte:window
	onkeydown={(e: KeyboardEvent) => {
		if (modal.component && modal.closable && e.key === 'Escape') closeModal();
	}}
/>

{#if modal.component}
	<div
		class="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
		onclick={(e) => {
			if (modal.closable && e.target === e.currentTarget) closeModal();
		}}
		role="presentation"
	>
		<div
			class="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-lg border border-neutral-500 bg-black p-6"
			role="dialog"
			aria-modal="true"
			tabindex="-1"
		>
			{#if modal.closable}
				<button class="btn-icon absolute top-3 right-3" aria-label="Close" onclick={closeModal}>
					<X class="size-5" />
				</button>
			{/if}
			<modal.component {...modal.props} />
		</div>
	</div>
{/if}
