<script lang="ts">
	import { closeModal, getModal } from '#lib/client/modal.svelte.ts';
	import { X } from '@lucide/svelte';
	import { tick } from 'svelte';

	const modal = $derived(getModal());
	let dialog = $state<HTMLElement>();

	// Focus the first text field of a newly opened modal, unless one already took focus
	$effect(() => {
		if (!dialog) return;
		const el = dialog;
		void tick().then(() => {
			if (el.contains(document.activeElement)) return;
			el.querySelector<HTMLElement>(
				'input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="file"]):not([disabled]), textarea:not([disabled])'
			)?.focus();
		});
	});
</script>

<svelte:window
	onkeydown={(e: KeyboardEvent) => {
		if (modal.component && modal.closable && e.key === 'Escape') closeModal();
	}}
/>

{#if modal.component}
	<div
		class="fixed inset-0 z-40 flex items-center justify-center bg-overlay p-4 backdrop-blur-[2px]"
		onclick={(e) => {
			if (modal.closable && e.target === e.currentTarget) closeModal();
		}}
		role="presentation"
	>
		<div
			class="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-panel p-6 shadow-[var(--shadow)]"
			bind:this={dialog}
			role="dialog"
			aria-modal="true"
			tabindex="-1"
		>
			{#if modal.closable}
				<button class="btn-icon absolute top-4 right-4" aria-label="Close" onclick={closeModal}>
					<X class="size-5" />
				</button>
			{/if}
			<modal.component {...modal.props} />
		</div>
	</div>
{/if}
