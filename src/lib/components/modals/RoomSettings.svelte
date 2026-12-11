<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import {
		createRoomConnectorSecrets,
		decryptString,
		encryptString,
		encryptSymmetricKeyAsymmetrical,
		formatRoomConnectorCode,
		importPublicKey,
		isConnectorCode
	} from '#lib/client/crypto.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Ban, Cable, Check, Crown, DoorOpen, Pencil, Plus, Trash2, Undo2, UserPlus, X } from '@lucide/svelte';
	import Avatar from '../Avatar.svelte';
	import { trimToLimit } from '#lib/limits.ts';
	import LimitedInput from '../LimitedInput.svelte';
	import NumericInput from '../NumericInput.svelte';
	import { inviteWithConnector, resolveUserConnector } from '../../../routes/api/account.remote';
	import {
		approveJoinRequest,
		createRoomConnector,
		declineJoinRequest,
		deleteRoom,
		deleteRoomConnector,
		getRoom,
		getRoomConnectors,
		liftRoomBan,
		renameRoom,
		transferOwnership
	} from '../../../routes/api/rooms.remote';
	import { getMemberships } from '../../../routes/(main)/remote';
	import ConnectorRow from '../ConnectorRow.svelte';
	import HelpTip from '../HelpTip.svelte';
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
	let requiresApproval = $state(false);

	const answerRequest = async (requestId: string, approve: boolean) => {
		busy = true;
		await attempt(
			() => thenRefresh((approve ? approveJoinRequest : declineJoinRequest)(requestId), getRoom(roomId)),
			approve ? 'Request approved' : 'Request declined'
		);
		busy = false;
	};

	const liftBan = async (banId: string, name: string) => {
		if (!confirm(`Allow ${name} to join again? They also need a connector or an invite.`)) return;
		busy = true;
		await attempt(() => thenRefresh(liftRoomBan(banId), getRoom(roomId)), `${name} can join again`);
		busy = false;
	};

	const decryptBanName = async (nameEncrypted: Uint8Array | null) =>
		nameEncrypted ? decryptString(await roomKey, nameEncrypted).catch(() => 'Unknown member') : 'Unknown member';

	const requestAvatar = (request: (typeof room.joinRequests)[number]) =>
		request.avatarFileId && request.avatarKeyEncrypted
			? { fileId: request.avatarFileId, keyEncrypted: request.avatarKeyEncrypted as Uint8Array<ArrayBuffer> }
			: null;
	let userConnectorCode = $state('');
	let busy = $state(false);

	const connectorCode = async (connector: (typeof connectors)[number]) =>
		formatRoomConnectorCode(connector.code, await decryptString(await roomKey, connector.secretEncrypted));

	const createConnector = async () => {
		busy = true;
		await attempt(async () => {
			const key = await roomKey;
			const { secret, verifier, roomKeyEncrypted } = await createRoomConnectorSecrets(key);
			const secretEncrypted = await encryptString(key, secret);
			await thenRefresh(createRoomConnector({ roomId, roomKeyEncrypted, verifier, secretEncrypted, usesLeft, requiresApproval }), getRoomConnectors(roomId));
		}, 'Room connector created');
		busy = false;
	};

	const invite = async (e: SubmitEvent) => {
		e.preventDefault();
		busy = true;
		await attempt(async () => {
			const code = userConnectorCode;
			if (!isConnectorCode(code)) throw new Error('User connector codes have 6 digits');

			const { publicKey } = await resolveUserConnector(code);
			const roomKeyEncrypted = await encryptSymmetricKeyAsymmetrical(await importPublicKey(publicKey), await roomKey);
			await inviteWithConnector({ roomId, code, roomKeyEncrypted });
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

	{#if room.joinRequests.length > 0}
		<section class="flex flex-col gap-2 border-t border-line pt-4">
			<h3 class="section-title"><DoorOpen class="size-4 text-warn" /> Join requests</h3>
			<ul class="flex flex-col divide-y divide-line rounded border border-line">
				{#each room.joinRequests as request (request.id)}
					<li class="flex items-center gap-2 px-3 py-2" data-testid="join-request">
						<Avatar avatar={requestAvatar(request)} wrappingKey={roomKey} nameEncrypted={request.nameEncrypted} size="sm" />
						<span class="min-w-0 flex-1 truncate text-sm">
							{#await decryptString(await roomKey, request.nameEncrypted) then name}{name}{/await}
						</span>
						<button class="btn" disabled={busy} onclick={() => answerRequest(request.id, true)}>
							<Check class="size-4 text-success" /> Approve
						</button>
						<button class="btn" disabled={busy} onclick={() => answerRequest(request.id, false)}>
							<X class="size-4 text-danger" /> Decline
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<section class="flex flex-col gap-2 border-t border-line pt-4">
		<h3 class="section-title"><UserPlus class="size-4 text-accent" /> Invite a user</h3>
		<p class="text-sm text-muted">Enter the code from their account page.</p>
		<form class="flex gap-2" onsubmit={invite}>
			<NumericInput
				length={6}
				segments={2}
				bind:input={userConnectorCode}
				aria-label="User connector code"
				required
				class="min-w-0 flex-1 font-mono"
			/>
			<button class="btn btn-accent" disabled={busy}>Invite</button>
		</form>
	</section>

	<section class="flex flex-col gap-2 border-t border-line pt-4">
		<h3 class="section-title">
			<Cable class="size-4 text-success" /> Room connectors
			<HelpTip label="About room connectors">Anyone with a room connector code can join this room.</HelpTip>
		</h3>
		<div class="flex flex-wrap items-center gap-2">
			<UsesPicker bind:usesLeft />
			<label class="flex items-center gap-1.5 text-sm">
				<input type="checkbox" bind:checked={requiresApproval} />
				Ask me before people join
			</label>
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
							label={connector.requiresApproval ? 'Room connector · needs approval' : 'Room connector'}
							usesLeft={connector.usesLeft}
							createdAt={connector.createdAt}
							onDelete={() => thenRefresh(deleteRoomConnector(connector.id), getRoomConnectors(roomId))}
						/>
					{/await}
				{/each}
			</ul>
		{/if}
	</section>

	{#if room.bans.length > 0}
		<section class="flex flex-col gap-2 border-t border-line pt-4">
			<h3 class="section-title">
				<Ban class="size-4 text-danger" /> Removed by votes
				<HelpTip label="About removals">
					Members reported for breaking the room's rules. They cannot join again unless you allow it.
				</HelpTip>
			</h3>
			<ul class="flex flex-col divide-y divide-line rounded border border-line">
				{#each room.bans as ban (ban.id)}
					{#await decryptBanName(ban.nameEncrypted) then name}
						<li class="flex items-center gap-2 px-3 py-2" data-testid="room-ban">
							<span class="min-w-0 flex-1 truncate text-sm">{name}</span>
							<span class="text-xs text-muted">{new Date(String(ban.createdAt)).toLocaleDateString()}</span>
							<button class="btn" disabled={busy} onclick={() => liftBan(ban.id, name)}>
								<Undo2 class="size-4 text-accent" /> Allow back
							</button>
						</li>
					{/await}
				{/each}
			</ul>
		</section>
	{/if}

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
