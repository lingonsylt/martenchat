<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { Plus } from '@lucide/svelte';
	import { createUserConnector, deleteUserConnector, getAccountData, getUserConnectors } from '../../../routes/api/account.remote';
	import ConnectorRow from '../ConnectorRow.svelte';
	import HelpTip from '../HelpTip.svelte';
	import UsesPicker from '../UsesPicker.svelte';

	const account = $derived(await getAccountData());
	const connectors = $derived(await getUserConnectors());

	let usesLeft = $state<number | null>(1);
	let busy = $state(false);

	const create = async () => {
		busy = true;
		await attempt(() => thenRefresh(createUserConnector({ usesLeft }), getUserConnectors()), 'Connector created');
		busy = false;
	};
</script>

<section id="connectors" class="flex scroll-mt-6 flex-col gap-3 border-t border-line py-7 first:border-t-0 first:pt-0">
	<h2 class="section-title">
		User connectors
		<HelpTip label="About user connectors">
			Give a user connector code to a room owner so they can invite you. The room key is encrypted for you, so
			only you can read the invite.
		</HelpTip>
	</h2>
	<div class="flex flex-wrap items-center gap-2">
		<UsesPicker bind:usesLeft />
		<button class="btn btn-accent" onclick={create} disabled={busy || !account.publicKey}>
			<Plus class="size-4" /> Create connector
		</button>
		{#if !account.publicKey}
			<span class="text-xs text-muted">Setting up encryption keys…</span>
		{/if}
	</div>
	{#if connectors.length > 0}
		<ul class="flex flex-col divide-y divide-line rounded-xl bg-card">
			{#each connectors as connector (connector.id)}
				<ConnectorRow
					code={connector.code}
					label="User connector"
					usesLeft={connector.usesLeft}
					createdAt={connector.createdAt}
					onDelete={() => thenRefresh(deleteUserConnector(connector.id), getUserConnectors())}
				/>
			{/each}
		</ul>
	{/if}
</section>
