<script lang="ts">
	import { keys } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import type { Memberships } from '#lib/types.ts';
	import { resolve } from '$app/paths';
	import Cryptext from './Cryptext.svelte';
	import CreateRoom from './modals/CreateRoom.svelte';
	import JoinRoom from './modals/JoinRoom.svelte';

	interface Props {
		memberships: Memberships;
	}

	const { memberships }: Props = $props();
</script>

{#if memberships.length === 0}
	<p class="px-3 py-2 text-sm text-text-muted">No rooms</p>
{/if}
<ul class="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
	<a href={resolve('/(main)')} class="nav-item">Home</a>
	{#each memberships as membership (membership.room!.id)}
		{@const room = membership.room!}
		<a href={resolve('/(main)/room/[roomId]', { roomId: room.id })} class="nav-item"
			><Cryptext encr={room.nameEncrypted} key={keys.getRoom(room.id)} kind="name" /></a
		>
	{/each}
</ul>
<div class="flex flex-col gap-2 border-t border-border p-2">
	<button onclick={() => openModal(CreateRoom)} class="btn btn-primary">Create room</button>
	<button onclick={() => openModal(JoinRoom)} class="btn btn-ghost">Join room</button>
</div>
