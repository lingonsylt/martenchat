<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { decryptPrivateKey, decryptString, decryptSymmetricKeyAsymmetrical } from '#lib/client/crypto.ts';
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { Check, Mail, X } from '@lucide/svelte';
	import { declineInvite, getAccountData, getInvites } from '../../../routes/api/account.remote';
	import AcceptInvite from '../modals/AcceptInvite.svelte';

	const account = $derived(await getAccountData());
	const invites = $derived(await getInvites());

	// Invites carry the room key encrypted with the user's public key
	const privateKey = $derived(
		account.privateKeyEncrypted
			? getMasterKey().then((masterKey) => decryptPrivateKey(masterKey, account.privateKeyEncrypted!))
			: null
	);

	const openInvite = async (invite: (typeof invites)[number]) => {
		if (!privateKey || !invite.room) return;
		const room = invite.room;
		const roomKey = await decryptSymmetricKeyAsymmetrical(await privateKey, invite.roomKeyEncrypted);
		const roomName = await decryptString(roomKey, room.nameEncrypted);
		return { roomKey, roomName };
	};

	const accept = (invite: (typeof invites)[number]) =>
		attempt(async () => {
			const opened = await openInvite(invite);
			if (!opened) throw new Error('This invite cannot be opened');
			openModal(AcceptInvite, { inviteId: invite.id, ...opened });
		});

	const decline = (inviteId: string) =>
		attempt(() => thenRefresh(declineInvite(inviteId), getInvites()), 'Invite declined');
</script>

<section id="invites" class="flex flex-col gap-3 border-b border-line p-6">
	<h2 class="section-title"><Mail class="size-4 text-warn" /> Invites</h2>
	{#if invites.length === 0}
		<p class="text-sm text-muted">No pending invites.</p>
	{:else}
		<ul class="flex flex-col divide-y divide-line rounded border border-line">
			{#each invites as invite (invite.id)}
				<li class="flex items-center gap-3 px-3 py-2" data-testid="invite">
					<span class="flex-1 truncate">
						{#await openInvite(invite)}
							<span class="text-neutral-600">…</span>
						{:then opened}
							{opened?.roomName ?? 'Unknown room'}
						{:catch}
							<span class="text-danger italic">undecryptable invite</span>
						{/await}
					</span>
					<button class="btn btn-accent" onclick={() => accept(invite)}><Check class="size-4" /> Accept</button>
					<button class="btn" onclick={() => decline(invite.id)}><X class="size-4 text-danger" /> Decline</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>
