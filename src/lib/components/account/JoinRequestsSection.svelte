<script lang="ts">
	// The user's pending requests to join rooms, which they can take back
	import { decryptString, decryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { DoorOpen, X } from '@lucide/svelte';
	import { cancelJoinRequest, getMyJoinRequests } from '../../../routes/api/account.remote';

	const requests = $derived(await getMyJoinRequests());

	// The request holds the room key encrypted with the master key, like a membership
	const roomName = async (request: (typeof requests)[number]) => {
		if (!request.room) return 'A deleted room';
		const roomKey = await decryptSymmetricKeySymmetrical(await getMasterKey(), request.roomKeyEncrypted);
		return decryptString(roomKey, request.room.nameEncrypted);
	};

	const cancel = (requestId: string) =>
		attempt(() => thenRefresh(cancelJoinRequest(requestId), getMyJoinRequests()), 'Join request withdrawn');
</script>

{#if requests.length > 0}
	<section class="flex flex-col gap-3 border-b border-line p-6">
		<h2 class="section-title"><DoorOpen class="size-4 text-warn" /> Join requests</h2>
		<p class="text-sm text-muted">Waiting for the owners of these rooms to let you in.</p>
		<ul class="flex flex-col divide-y divide-line rounded border border-line">
			{#each requests as request (request.id)}
				<li class="flex items-center gap-3 px-3 py-2" data-testid="my-join-request">
					<span class="min-w-0 flex-1 truncate">
						{#await roomName(request)}
							<span class="text-neutral-600">…</span>
						{:then name}
							{name}
						{:catch}
							<span class="text-danger italic">undecryptable</span>
						{/await}
					</span>
					<span class="text-xs text-muted">{new Date(String(request.createdAt)).toLocaleDateString()}</span>
					<button class="btn" onclick={() => cancel(request.id)}><X class="size-4 text-danger" /> Withdraw</button>
				</li>
			{/each}
		</ul>
	</section>
{/if}
