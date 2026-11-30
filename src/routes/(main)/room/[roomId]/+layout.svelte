<script lang="ts">
	import { keys } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { store } from '#lib/client/stores.svelte.ts';
	import Cryptext from '#lib/components/Cryptext.svelte';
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

{#if room && key}
	<div class="flex h-full flex-1">
		<aside class="flex flex-col border-r px-4">
			<h1><Cryptext encr={room.nameEncrypted} {key} kind="name" /></h1>
			<TopicList topics={room.topics} roomId={room.id} />
		</aside>
		<div class="flex-1">
			{@render children()}
		</div>
		<aside class="border-l">
			<h3>Members</h3>
			<ul>
				{#each room.memberships as member (member.id)}
					<p><Cryptext encr={member.nameEncrypted} {key} kind="name" /></p>
				{/each}
			</ul>
		</aside>
	</div>
{:else}
	<p>Loading</p>
{/if}
