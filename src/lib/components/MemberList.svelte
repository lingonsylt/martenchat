<script lang="ts">
	// The members of a room, with report counts, and removal for the owner
	import { decryptString } from '#lib/client/crypto.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { Crown, Flag, UserMinus } from '@lucide/svelte';
	import { getRoom, removeMember } from '../../routes/api/rooms.remote';
	import Avatar from './Avatar.svelte';
	import Cryptext from './Cryptext.svelte';

	interface Props {
		roomId: string;
	}
	const { roomId }: Props = $props();

	const room = $derived(await getRoom(roomId));
	const key = $derived(getRoomKey(roomId));

	type Member = (typeof room.memberships)[number];

	const avatarOf = (member: Member) =>
		member.avatarFileId && member.avatarKeyEncrypted
			? { fileId: member.avatarFileId, keyEncrypted: member.avatarKeyEncrypted as Uint8Array<ArrayBuffer> }
			: null;

	const remove = async (member: Member) => {
		const name = await decryptString(await key, member.nameEncrypted).catch(() => 'this member');
		if (!confirm(`Remove ${name} from the room?`)) return;
		await attempt(() => thenRefresh(removeMember(member.id), getRoom(roomId)), 'Member removed');
	};
</script>

<ul class="flex min-h-0 flex-col gap-0.5 overflow-y-auto px-2.5 pb-3">
	{#each room.memberships as member (member.id)}
		<li class="group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors hover:bg-hover" data-testid="member">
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
			{#if member.id === room.myMembershipId}
				<span class="shrink-0 text-[11px] text-muted">you</span>
			{/if}
			{#if member.isOwner}
				<span class="flex shrink-0 items-center gap-1 text-[11px] text-warn">
					<Crown class="size-3" aria-hidden="true" /><span>owner</span>
				</span>
			{:else if room.isOwner}
				<button
					class="btn-icon -my-1 opacity-0 group-hover:opacity-100 hover:text-danger focus:opacity-100"
					aria-label="Remove member"
					title="Remove from room"
					onclick={() => remove(member)}
				>
					<UserMinus class="size-3.5" />
				</button>
			{/if}
		</li>
	{/each}
</ul>
