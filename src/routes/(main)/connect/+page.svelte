<script lang="ts">
	import { openModal } from '#lib/client/modal.svelte.ts';
	import AcceptInvite from '#lib/components/modals/AcceptInvite.svelte';
	import { getRoomInvites } from '../../api/connect.remote';

	const invites = await getRoomInvites();
</script>

<div class="mx-auto flex w-full max-w-lg flex-col gap-3 p-6">
	{#each invites as invite (invite.id)}
		<div class="card flex items-center justify-between gap-3 p-3">
			<span class="code-display text-sm">{invite.codeUsed}</span>
			<button onclick={() => openModal(AcceptInvite, { invite })} class="btn btn-primary">
				Accept
			</button>
		</div>
	{/each}
</div>
