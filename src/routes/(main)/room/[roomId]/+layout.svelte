<script lang="ts">
	import { keys } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { store } from '#lib/client/stores.svelte.ts';
	import Cryptext from '#lib/components/Cryptext.svelte';
	import InviteToRoom from '#lib/components/modals/InviteToRoom.svelte';
	import TopicList from '#lib/components/TopicList.svelte';
	import type { LayoutProps } from '../../../$types';
	import { getRoom } from '../../../api/rooms.remote';

	const { params, children }: LayoutProps = $props();

	const roomId = $derived(params.roomId);

	$effect(() => {
		if (roomId) {
			getRoom(roomId).then((r) => store.addRoom(r));
		}
	});
	const room = $derived(roomId ? await getRoom(roomId) : null);

	const key = $derived(room ? keys.getRoom(room.id) : null);
</script>

{#if room}
	<div class="flex h-full flex-1">
		<aside class="flex w-64 flex-col border-r border-border bg-surface-raised">
			<div class="flex items-center justify-between gap-2 border-b border-border p-3">
				<h1 class="truncate text-base font-semibold">
					<Cryptext encr={room.nameEncrypted} {key} kind="name" />
				</h1>
				<button
					onclick={() => openModal(InviteToRoom, { roomId: room.id })}
					class="btn btn-ghost px-2 py-1 text-xs">Invite</button
				>
			</div>
			<TopicList topics={room.topics} roomId={room.id} />
		</aside>
		<div class="flex min-w-0 flex-1 flex-col">
			{@render children()}
		</div>
		<aside class="flex w-56 flex-col border-l border-border bg-surface-raised">
			<h3 class="sidebar-title border-b border-border py-3">Members</h3>
			<ul class="flex flex-col gap-1 overflow-y-auto p-2">
				{#each room.memberships as member (member.id)}
					<li class="nav-item">
						<Cryptext encr={member.nameEncrypted} {key} kind="name" />
					</li>
				{/each}
			</ul>
		</aside>
	</div>
{:else}
	<p class="flex h-full items-center justify-center text-text-muted">Loading</p>
{/if}
