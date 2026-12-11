<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import {
		createRoomConnectorSecrets,
		decryptString,
		encryptString,
		encryptSymmetricKeyAsymmetrical,
		formatRoomConnectorCode,
		importPublicKey,
		isUuid
	} from '#lib/client/crypto.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Cable, Crown, Pencil, Plus, Trash2, UserPlus } from '@lucide/svelte';
	import { trimToLimit } from '#lib/limits.ts';
	import LimitedInput from '../LimitedInput.svelte';
	import { inviteWithConnector, resolveUserConnector } from '../../../routes/api/account.remote';
	import {
		createRoomConnector,
		deleteRoom,
		deleteRoomConnector,
		getRoom,
		getRoomConnectors,
		renameRoom,
		transferOwnership
	} from '../../../routes/api/rooms.remote';
	import { getMemberships } from '../../../routes/(main)/remote';
	import ConnectorRow from '../ConnectorRow.svelte';
	import UsesPicker from '../UsesPicker.svelte';

	interface Props {
		roomId: string;
		roomName: string;
	}
	const { roomId, roomName }: Props = $props();

	const roomKey = $derived(getRoomKey(roomId));
	const connectors = $derived(await getRoomConnectors(roomId));

	const room = $derived(await getRoom(roomId));
	// Everyone but the owner, by decrypted name
	const otherMembers = $derived(
		await Promise.all(
			room.memberships
				.filter((member) => member.id !== room.myMembershipId)
				.map(async (member) => ({
					id: member.id,
					name: await decryptString(await roomKey, member.nameEncrypted).catch(() => 'Unnamed member')
				}))
		)
	);
	let newOwnerId = $state('');

	// svelte-ignore state_referenced_locally -- the initial value of the field
	let newName = $state(roomName);

	const rename = async (e: SubmitEvent) => {
		e.preventDefault();
		busy = true;
		await attempt(async () => {
			const name = trimToLimit('name', newName.trim());
			if (!name) throw new Error('Please enter a name');
			const nameEncrypted = await encryptString(await roomKey, name);
			await thenRefresh(renameRoom({ roomId, nameEncrypted }), getRoom(roomId), getMemberships());
		}, 'Room renamed');
		busy = false;
	};

	const transfer = async (e: SubmitEvent) => {
		e.preventDefault();
		const newOwner = otherMembers.find((member) => member.id === newOwnerId);
		if (!newOwner || !confirm(`Make ${newOwner.name} the owner? You will no longer be able to manage this room.`)) return;
		busy = true;
		const done = await attempt(async () => {
			await thenRefresh(transferOwnership({ roomId, membershipId: newOwner.id }), getRoom(roomId));
			return true;
		}, `${newOwner.name} now owns the room`);
		busy = false;
		if (done) closeModal();
	};

	let usesLeft = $state<number | null>(1);
	let userConnectorCode = $state('');
	let busy = $state(false);

	const connectorCode = async (connector: (typeof connectors)[number]) =>
		formatRoomConnectorCode(connector.id, await decryptString(await roomKey, connector.secretEncrypted));

	const createConnector = async () => {
		busy = true;
		await attempt(async () => {
			const key = await roomKey;
			const { secret, verifier, roomKeyEncrypted } = await createRoomConnectorSecrets(key);
			const secretEncrypted = await encryptString(key, secret);
			await thenRefresh(createRoomConnector({ roomId, roomKeyEncrypted, verifier, secretEncrypted, usesLeft }), getRoomConnectors(roomId));
		}, 'Room connector created');
		busy = false;
	};

	const invite = async (e: SubmitEvent) => {
		e.preventDefault();
		busy = true;
		await attempt(async () => {
			const connectorId = userConnectorCode.trim();
			if (!isUuid(connectorId)) throw new Error('This is not a valid user connector code');

			const { publicKey } = await resolveUserConnector(connectorId);
			const roomKeyEncrypted = await encryptSymmetricKeyAsymmetrical(await importPublicKey(publicKey), await roomKey);
			await inviteWithConnector({ roomId, connectorId, roomKeyEncrypted });
			userConnectorCode = '';
		}, 'Invite sent');
		busy = false;
	};

	const removeRoom = async () => {
		if (!confirm(`Delete "${roomName}" with all its topics and messages? This cannot be undone.`)) return;
		const done = await attempt(async () => {
			await thenRefresh(deleteRoom(roomId), getMemberships());
			return true;
		}, 'Room deleted');
		if (done) {
			closeModal();
			await goto(resolve('/(main)'));
		}
	};
</script>

<div class="flex flex-col gap-6">
	<h2 class="text-lg">Settings for <span class="text-accent">{roomName}</span></h2>

	<section class="flex flex-col gap-2">
		<h3 class="section-title"><Pencil class="size-4 text-accent" /> Room name</h3>
		<form class="flex gap-2" onsubmit={rename}>
			<LimitedInput bind:input={newName} kind="name" required class="min-w-0 flex-1" aria-label="Room name" />
			<button class="btn" disabled={busy}>Rename</button>
		</form>
	</section>

	<section class="flex flex-col gap-2 border-t border-line pt-4">
		<h3 class="section-title"><UserPlus class="size-4 text-accent" /> Invite a user</h3>
		<p class="text-sm text-muted">Ask them for a user connector code (on their account page).</p>
		<form class="flex gap-2" onsubmit={invite}>
			<input
				type="text"
				bind:value={userConnectorCode}
				placeholder="User connector code"
				required
				autocomplete="off"
				class="min-w-0 flex-1 font-mono text-xs"
			/>
			<button class="btn btn-accent" disabled={busy}>Invite</button>
		</form>
	</section>

	<section class="flex flex-col gap-2 border-t border-line pt-4">
		<h3 class="section-title"><Cable class="size-4 text-success" /> Room connectors</h3>
		<p class="text-sm text-muted">Anyone with a room connector code can join this room.</p>
		<div class="flex flex-wrap items-center gap-2">
			<UsesPicker bind:usesLeft />
			<button class="btn btn-accent" onclick={createConnector} disabled={busy}>
				<Plus class="size-4" /> Create
			</button>
		</div>
		{#if connectors.length > 0}
			<ul class="flex flex-col divide-y divide-line rounded border border-line">
				{#each connectors as connector (connector.id)}
					{#await connectorCode(connector) then code}
						<ConnectorRow
							{code}
							label="Room connector"
							usesLeft={connector.usesLeft}
							createdAt={connector.createdAt}
							onDelete={() => thenRefresh(deleteRoomConnector(connector.id), getRoomConnectors(roomId))}
						/>
					{/await}
				{/each}
			</ul>
		{/if}
	</section>

	<section class="flex flex-col gap-2 border-t border-line pt-4">
		<h3 class="section-title"><Crown class="size-4 text-warn" /> Transfer ownership</h3>
		{#if otherMembers.length === 0}
			<p class="text-sm text-muted">There is nobody to transfer the room to yet.</p>
		{:else}
			<form class="flex gap-2" onsubmit={transfer}>
				<select bind:value={newOwnerId} required class="min-w-0 flex-1" aria-label="New owner">
					<option value="" disabled>Choose a member</option>
					{#each otherMembers as member (member.id)}
						<option value={member.id}>{member.name}</option>
					{/each}
				</select>
				<button class="btn" disabled={busy || !newOwnerId}>Transfer</button>
			</form>
		{/if}
	</section>

	<section class="flex flex-col gap-2 border-t border-line pt-4">
		<h3 class="section-title"><Trash2 class="size-4 text-danger" /> Delete room</h3>
		<button class="btn btn-danger w-fit" onclick={removeRoom}>Delete room</button>
	</section>
</div>
