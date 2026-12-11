<script lang="ts">
	import { dismissToast, getToasts } from '#lib/client/toast.svelte.ts';
	import { CircleAlert, CircleCheck, Info, X } from '@lucide/svelte';

	const toasts = $derived(getToasts());
</script>

<div class="fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
	{#each toasts as toast (toast.id)}
		<div
			role={toast.kind === 'error' ? 'alert' : 'status'}
			data-testid="toast-{toast.kind}"
			class={[
				'flex items-start gap-2 rounded border bg-black px-3 py-2 text-sm shadow-lg',
				toast.kind === 'error' && 'border-danger',
				toast.kind === 'success' && 'border-success',
				toast.kind === 'info' && 'border-accent'
			]}
		>
			{#if toast.kind === 'error'}
				<CircleAlert class="mt-0.5 size-4 shrink-0 text-danger" />
			{:else if toast.kind === 'success'}
				<CircleCheck class="mt-0.5 size-4 shrink-0 text-success" />
			{:else}
				<Info class="mt-0.5 size-4 shrink-0 text-accent" />
			{/if}
			{#if toast.href}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- already resolved by the caller -->
				<a class="flex-1 break-words underline-offset-2 hover:underline" href={toast.href} onclick={() => dismissToast(toast.id)}>
					{toast.message}
				</a>
			{:else}
				<p class="flex-1 break-words">{toast.message}</p>
			{/if}
			<button class="btn-icon -m-1" aria-label="Dismiss" onclick={() => dismissToast(toast.id)}>
				<X class="size-4" />
			</button>
		</div>
	{/each}
</div>
