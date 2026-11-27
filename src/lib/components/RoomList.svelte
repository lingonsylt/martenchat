<script lang="ts">
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { getRoomKey } from '#lib/client/keys.svelte.ts';
	import type { Memberships } from '#lib/types.ts';
	import { resolve } from '$app/paths';
	import Cryptext from './Cryptext.svelte';
	import CreateRoom from './modals/CreateRoom.svelte';

	interface Props {
		memberships: Memberships;
	}

	const { memberships }: Props = $props();
</script>

{#if memberships.length === 0}
	<p>No rooms</p>
{/if}
<ul class="flex flex-1 flex-col">
	{#each memberships as membership (membership.room?.id)}
		{@const room = membership.room}
		{@const key = room ? getRoomKey(room.id) : null}
		{#if !room || !key}
			<p>broken membership error flizz</p>
		{:else}
			<a href={resolve('/(main)/room/[roomId]', { roomId: room.id })}
				><Cryptext encr={room.nameEncrypted} {key} kind="name" /></a
			>
		{/if}
	{/each}
	<button onclick={() => openModal(CreateRoom)}> Create room </button>
</ul>
