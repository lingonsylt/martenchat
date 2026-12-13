<script lang="ts">
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { setMember } from '#lib/client/state.svelte.ts';
	import { decryptString } from '#lib/client/crypto.ts';
	import Cryptext from '#lib/components/Cryptext.svelte';
	import TopicList from '#lib/components/TopicList.svelte';
	import EditRoomProfile from '#lib/components/modals/EditRoomProfile.svelte';
	import RoomSettings from '#lib/components/modals/RoomSettings.svelte';
	import MemberList from '#lib/components/MemberList.svelte';
	import Members from '#lib/components/modals/Members.svelte';
	import { isMembersOpen, toggleMembers } from '#lib/client/ui.svelte.ts';
	import { Lock, Settings, UserPen, Users, X } from '@lucide/svelte';
	import type { LayoutProps } from './$types';
	import { page } from '$app/state';
	import { getRoom } from '../../../api/rooms.remote';

	const { params, children }: LayoutProps = $props();

	const room = $derived(await getRoom(params.roomId));
	const key = $derived(getRoomKey(room.id));

	const avatarOf = (member: (typeof room.memberships)[number]) =>
		member.avatarFileId && member.avatarKeyEncrypted
			? { fileId: member.avatarFileId, keyEncrypted: member.avatarKeyEncrypted as Uint8Array<ArrayBuffer> }
			: null;

	const me = $derived(room.memberships.find((member) => member.id === room.myMembershipId));

	$effect(() => {
		for (const member of room.memberships) {
			setMember(member.id, { nameEncrypted: member.nameEncrypted, avatar: avatarOf(member), isOwner: member.isOwner });
		}
	});

	const openSettings = async () => {
		const roomName = await decryptString(await key, room.nameEncrypted).catch(() => 'this room');
		openModal(RoomSettings, { roomId: room.id, roomName });
	};

	const editProfile = () => {
		if (!me) return;
		openModal(EditRoomProfile, {
			roomId: room.id,
			nameEncrypted: me.nameEncrypted,
			hasAvatar: !!avatarOf(me),
			isOwner: room.isOwner
		});
	};
</script>

<svelte:head><title>Room · mårtenchat</title></svelte:head>

<div class="flex min-w-0 flex-1">
	<!-- On small screens, either the topic list or the open topic is shown -->
	<aside
		class={[
			'min-w-0 flex-1 flex-col md:flex md:w-60 md:flex-none max-md:panel max-md:my-2 max-md:mr-2',
			page.params.topicId ? 'hidden' : 'flex'
		]}
	>
		<header class="px-5 pt-5 pb-1">
			<h1 class="truncate text-[17px] tracking-tight" data-testid="room-name">
				<Cryptext encr={room.nameEncrypted} {key} kind="name" />
			</h1>
			<p class="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
				<Lock class="size-3 text-accent" />
				Encrypted · {room.memberships.length} member{room.memberships.length === 1 ? '' : 's'}
			</p>
		</header>
		<TopicList topics={room.topics} roomId={room.id} isOwner={room.isOwner} />
		<div class="flex flex-col gap-0.5 p-2.5">
			<button class="nav-link text-sm lg:hidden" onclick={() => openModal(Members, { roomId: room.id })}>
				<Users class="size-4 text-muted" /> Members
			</button>
			<button class="nav-link text-sm" onclick={editProfile}>
				<UserPen class="size-4 text-muted" /> Edit my room profile
			</button>
			{#if room.isOwner}
				<button class="nav-link text-sm" onclick={openSettings}>
					<Settings class="size-4 text-muted" /> Room settings
					{#if room.joinRequests.length > 0}
						<span
							class="ml-auto rounded-full bg-warn-bg px-2 text-[11px] leading-5 text-warn"
							title="{room.joinRequests.length} join request{room.joinRequests.length === 1 ? '' : 's'}"
							data-testid="join-requests-badge"
						>
							{room.joinRequests.length}
						</span>
					{/if}
				</button>
			{/if}
		</div>
	</aside>

	<div
		class={[
			'panel my-2 mr-2 min-w-0 flex-1 overflow-hidden max-md:m-1.5 md:flex',
			page.params.topicId ? 'flex' : 'hidden',
			isMembersOpen() && 'lg:mr-0'
		]}
	>
		{@render children()}
	</div>

	{#if isMembersOpen()}
		<aside class="hidden w-60 shrink-0 flex-col lg:flex" aria-label="Members">
			<header class="flex items-center gap-2 px-5 pt-6 pb-2 text-xs text-muted">
				<h2 class="font-normal">Members · {room.memberships.length}</h2>
				<button class="btn-icon ml-auto" aria-label="Hide members" title="Hide members" onclick={toggleMembers}>
					<X class="size-4" />
				</button>
			</header>
			<MemberList roomId={room.id} />
		</aside>
	{/if}
</div>
