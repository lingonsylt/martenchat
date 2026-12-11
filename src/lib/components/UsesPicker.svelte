<script lang="ts">
	// Picks the usage limit of a connector: null = unlimited
	interface Props {
		usesLeft: number | null;
	}
	// eslint-disable-next-line no-useless-assignment
	let { usesLeft = $bindable() }: Props = $props();

	let mode = $state<'single' | 'limited' | 'unlimited'>('single');
	let limit = $state(5);

	$effect(() => {
		usesLeft = mode === 'single' ? 1 : mode === 'limited' ? Math.max(1, Math.min(1000, Math.floor(limit) || 1)) : null;
	});
</script>

<div class="flex flex-wrap items-center gap-2 text-sm">
	<select bind:value={mode} class="py-1 text-sm" aria-label="Usage limit">
		<option value="single">Single use</option>
		<option value="limited">Limited uses</option>
		<option value="unlimited">Unlimited uses</option>
	</select>
	{#if mode === 'limited'}
		<input type="number" min="1" max="1000" bind:value={limit} class="w-20 py-1 text-sm" aria-label="Number of uses" />
	{/if}
</div>
