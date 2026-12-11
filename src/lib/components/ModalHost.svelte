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
		class="modal-backdrop"
		onclick={(e) => {
			if (modal.closable && e.target === e.currentTarget) closeModal();
		}}
		role="presentation"
	>
		<div class="modal-panel" role="dialog" aria-modal="true" tabindex="-1">
			<modal.component {...modal.props} />
		</div>
	</div>
{/if}
