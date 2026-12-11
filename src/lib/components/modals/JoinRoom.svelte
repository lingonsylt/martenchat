<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import {
		decryptString,
		decryptSymmetricKeySymmetrical,
		encryptSymmetricKeySymmetrical,
		parseRoomConnectorCode
	} from '#lib/client/crypto.ts';
	import { getMasterKey, setRoomKey } from '#lib/client/keys.svelte.ts';
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { buildMembershipProfile, getAccountAvatar, loadProfileDefaults, type AvatarChoice } from '#lib/client/profile.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { getAccountData } from '../../../routes/api/account.remote';
	import { joinRoom, previewRoomConnector } from '../../../routes/api/rooms.remote';
	import { getMemberships } from '../../../routes/(main)/remote';
	import ProfileFields from '../ProfileFields.svelte';

	const account = $derived(await getAccountData());
	const hasProfileAvatar = $derived(!!getAccountAvatar(account));

	let code = $state('');
	let submitting = $state(false);

	// Set once the code has been checked
	let preview = $state<{
		connectorId: string;
		verifier: string;
		roomId: string;
		roomName: string;
		roomKey: CryptoKey;
	} | null>(null);

	// Default to the user's profile
	const profile = await untrack(() => loadProfileDefaults(account));

	let name = $state(profile.name);
	let avatar = $state<AvatarChoice>(profile.avatar);


	const checkCode = async (e: SubmitEvent) => {
		e.preventDefault();
		submitting = true;
		await attempt(async () => {
			const parsed = await parseRoomConnectorCode(code);
			if (!parsed) throw new Error('This is not a valid room connector code');

			const result = await previewRoomConnector({ connectorId: parsed.connectorId, verifier: parsed.verifier });
			if (result.alreadyMember) {
				closeModal();
				await goto(resolve('/(main)/room/[roomId]', { roomId: result.roomId }));
				return;
			}

			const roomKey = await decryptSymmetricKeySymmetrical(parsed.key, result.roomKeyEncrypted);
			preview = {
				connectorId: parsed.connectorId,
				verifier: parsed.verifier,
				roomId: result.roomId,
				roomName: await decryptString(roomKey, result.roomNameEncrypted),
				roomKey
			};
		});
		submitting = false;
	};

	const join = async (e: SubmitEvent) => {
		e.preventDefault();
		if (!preview) return;
		const { connectorId, verifier, roomId, roomKey } = preview;
		submitting = true;
		await attempt(async () => {
			const masterKey = await getMasterKey();
			const profile = await buildMembershipProfile({ name, avatar, account, masterKey, roomKey });
			const roomKeyEncrypted = await encryptSymmetricKeySymmetrical(masterKey, roomKey);

			await thenRefresh(joinRoom({
				connectorId,
				verifier,
				nameEncrypted: profile.nameEncrypted,
				roomKeyEncrypted,
				avatar: profile.avatar
			}), getMemberships());

			setRoomKey(roomId, roomKey);
			closeModal();
			await goto(resolve('/(main)/room/[roomId]', { roomId }));
		});
		submitting = false;
	};
</script>

{#if !preview}
	<form class="flex flex-col gap-4" onsubmit={checkCode}>
		<h2 class="text-lg">Join a room</h2>
		<p class="text-sm text-muted">Paste a room connector code you got from a room owner.</p>
		<label class="flex flex-col gap-1 text-sm">
			Room connector code
			<!-- svelte-ignore a11y_autofocus -->
			<input type="text" bind:value={code} required autofocus autocomplete="off" class="font-mono text-xs" />
		</label>
		<button class="btn btn-accent" disabled={submitting}>Continue</button>
	</form>
{:else}
	<form class="flex flex-col gap-4" onsubmit={join}>
		<h2 class="text-lg">Join <span class="text-accent">{preview.roomName}</span></h2>
		<ProfileFields bind:name bind:avatar {hasProfileAvatar} />
		<button class="btn btn-accent" disabled={submitting}>Join room</button>
	</form>
{/if}
