<script lang="ts">
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { setMember } from '#lib/client/state.svelte.ts';
	import { decryptString } from '#lib/client/crypto.ts';
	import Avatar from '#lib/components/Avatar.svelte';
	import Cryptext from '#lib/components/Cryptext.svelte';
	import TopicList from '#lib/components/TopicList.svelte';
	import EditRoomProfile from '#lib/components/modals/EditRoomProfile.svelte';
	import RoomSettings from '#lib/components/modals/RoomSettings.svelte';
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { Crown, Flag, Settings, UserMinus, UserPen, Users } from '@lucide/svelte';
	import type { LayoutProps } from './$types';
	import { page } from '$app/state';
	import { getRoom, removeMember } from '../../../api/rooms.remote';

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

	const remove = async (member: (typeof room.memberships)[number]) => {
		const name = await decryptString(await key, member.nameEncrypted).catch(() => 'this member');
		if (!confirm(`Remove ${name} from the room?`)) return;
		await attempt(() => thenRefresh(removeMember(member.id), getRoom(room.id)), 'Member removed');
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
	<aside class={['w-full shrink-0 flex-col border-r border-line md:flex md:w-56', page.params.topicId ? 'hidden' : 'flex']}>
		<header class="flex items-center gap-1 border-b border-line px-4 py-3">
			<h1 class="flex-1 truncate text-lg" data-testid="room-name">
				<Cryptext encr={room.nameEncrypted} {key} kind="name" />
			</h1>
			<button class="btn-icon" aria-label="Edit my room profile" title="Edit my room profile" onclick={editProfile}>
				<UserPen class="size-4" />
			</button>
			{#if room.isOwner}
				<button class="btn-icon relative" aria-label="Room settings" title="Room settings" onclick={openSettings}>
					<Settings class="size-4" />
					{#if room.joinRequests.length > 0}
						<span
							class="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-warn"
							title="{room.joinRequests.length} join request{room.joinRequests.length === 1 ? '' : 's'}"
							data-testid="join-requests-badge"
						></span>
					{/if}
				</button>
			{/if}
		</header>
		<TopicList topics={room.topics} roomId={room.id} isOwner={room.isOwner} />
	</aside>

	<div class={['min-w-0 flex-1 md:flex', page.params.topicId ? 'flex' : 'hidden']}>
		{@render children()}
	</div>

	<aside class="hidden w-56 shrink-0 flex-col border-l border-line lg:flex" aria-label="Members">
		<h2 class="section-title border-b border-line px-4 py-4">
			<Users class="size-4 text-accent" /> Members · {room.memberships.length}
		</h2>
		<ul class="flex flex-col gap-1 overflow-y-auto p-3">
			{#each room.memberships as member (member.id)}
				<li class="group flex items-center gap-2 rounded px-2 py-1" data-testid="member">
					<Avatar avatar={avatarOf(member)} wrappingKey={key} nameEncrypted={member.nameEncrypted} size="sm" />
					<span class="min-w-0 flex-1 truncate text-sm">
						<Cryptext encr={member.nameEncrypted} {key} kind="name" />
					</span>
					{#if member.reportCount > 0}
						<span
							class="flex shrink-0 items-center gap-0.5 text-xs text-danger"
							title="Reported for breaking the room's rules by {member.reportCount} of the {room.reportsNeeded} members needed to remove them"
							data-testid="member-reports"
						>
							<Flag class="size-3" />{member.reportCount}/{room.reportsNeeded}
						</span>
					{/if}
					{#if member.isOwner}
						<Crown class="size-3.5 shrink-0 text-warn" aria-label="Owner" />
					{:else if room.isOwner}
						<button
							class="btn-icon -my-1 opacity-0 group-hover:opacity-100 focus:opacity-100"
							aria-label="Remove member"
							title="Remove from room"
							onclick={() => remove(member)}
						>
							<UserMinus class="size-3.5 text-danger" />
						</button>
					{/if}
				</li>
			{/each}
		</ul>
	</aside>
</div>
