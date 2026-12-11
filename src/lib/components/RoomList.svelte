<script lang="ts">
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import { isRoomUnread } from '#lib/client/unread.svelte.ts';
	import type { Memberships } from '#lib/types.ts';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Hash, LogIn, Mail, Plus } from '@lucide/svelte';
	import { getInvites } from '../../routes/api/account.remote';
	import Cryptext from './Cryptext.svelte';
	import CreateRoom from './modals/CreateRoom.svelte';
	import JoinRoom from './modals/JoinRoom.svelte';

	interface Props {
		memberships: Memberships;
	}

	const { memberships }: Props = $props();

	const invites = $derived(await getInvites());
</script>

<nav class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label="Rooms">
	<h2 class="section-title mb-1 px-2">Rooms</h2>
	{#if memberships.length === 0}
		<p class="px-2 text-sm text-muted">No rooms yet. Create one or join with a connector.</p>
	{/if}
	{#each memberships as membership (membership.room?.id)}
		{@const room = membership.room}
		{#if room}
			<a
				href={resolve('/(main)/room/[roomId]', { roomId: room.id })}
				class={['nav-link', page.params.roomId === room.id && 'active']}
			>
				<Hash class="size-4 shrink-0 text-accent" />
				<span class="truncate"><Cryptext encr={room.nameEncrypted} key={getRoomKey(room.id)} kind="name" /></span>
				{#if isRoomUnread({ topics: room.topics.filter((t) => t.id !== page.params.topicId) })}
					<span class="ml-auto size-2 shrink-0 rounded-full bg-accent" title="Unread messages" data-testid="unread"></span>
				{/if}
			</a>
		{/if}
	{/each}

	{#if invites.length > 0}
		<a href={resolve('/(main)/account#invites')} class="nav-link mt-2 text-warn" data-testid="invites-link">
			<Mail class="size-4 shrink-0" />
			{invites.length} pending invite{invites.length === 1 ? '' : 's'}
		</a>
	{/if}

	<div class="mt-3 flex flex-col gap-1">
		<button class="nav-link text-sm text-muted" onclick={() => openModal(CreateRoom)}>
			<Plus class="size-4 text-success" /> Create room
		</button>
		<button class="nav-link text-sm text-muted" onclick={() => openModal(JoinRoom)}>
			<LogIn class="size-4 text-accent" /> Join room
		</button>
	</div>
</nav>
