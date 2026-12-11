<script lang="ts">
	import { attempt, toast } from '#lib/client/toast.svelte.ts';
	import { Copy, Trash2 } from '@lucide/svelte';

	interface Props {
		// The shareable code, or null if it is not known on this device (room connector secrets
		// are only shown once)
		code: string | null;
		label: string;
		usesLeft: number | null;
		createdAt: string | { toString(): string };
		onDelete: () => Promise<unknown>;
	}
	const { code, label, usesLeft, createdAt, onDelete }: Props = $props();

	const copy = async () => {
		if (!code) return;
		await attempt(() => navigator.clipboard.writeText(code));
		toast('Copied to clipboard', 'success');
	};

	const created = $derived(new Date(String(createdAt)).toLocaleString());
</script>

<li class="flex flex-col gap-2 px-3 py-2" data-testid="connector">
	<div class="flex items-center gap-2 text-sm">
		<span class="flex-1 text-muted">
			{label} · created {created} ·
			<span class={usesLeft === null ? 'text-success' : 'text-warn'} data-testid="connector-uses">
				{usesLeft === null ? 'unlimited uses' : `${usesLeft} use${usesLeft === 1 ? '' : 's'} left`}
			</span>
		</span>
		{#if code}
			<button class="btn-icon" aria-label="Copy code" onclick={copy}><Copy class="size-4 text-accent" /></button>
		{/if}
		<button class="btn-icon" aria-label="Delete connector" onclick={() => attempt(onDelete, 'Connector deleted')}>
			<Trash2 class="size-4 text-danger" />
		</button>
	</div>
	{#if code}
		<code class="code" data-testid="connector-code">{code}</code>
	{/if}
</li>
