<script lang="ts">
	import { closeModal, getModal } from '#lib/client/modal.svelte.ts';

	const modal = $derived(getModal());
</script>

<svelte:window
	onkeydown={(e: KeyboardEvent) => {
		if (modal.component && modal.closable && e.key === 'Escape') closeModal();
	}}
/>

{#if modal.component}
	<div
		class="fixed inset-0 z-40 flex items-center justify-center bg-black/50"
		onclick={(e) => {
			if (modal.closable && e.target === e.currentTarget) closeModal();
		}}
		role="presentation"
	>
		<div
			class="max-h-[90dvh] max-w-[90dvw] border bg-white"
			role="dialog"
			aria-modal="true"
			tabindex="-1"
		>
			<modal.component {...modal.props} />
		</div>
	</div>
{/if}
