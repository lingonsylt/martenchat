<script lang="ts">
	import { closeModal, getModal } from '#lib/client/modal.svelte.ts';

	const modal = $derived(getModal());
</script>

{#if modal.component}
	<div
		class="fixed inset-0 z-40 flex items-center justify-center bg-black/50"
		onclick={() => closeModal()}
		onkeyup={(e: KeyboardEvent) => {
			if (e.key === 'Escape') closeModal();
		}}
		role="presentation"
	>
		<div class="max-h-[90dvh] max-w-[90dvw]" role="dialog" aria-modal="true">
			<modal.component {...modal.props} />
		</div>
	</div>
{/if}
