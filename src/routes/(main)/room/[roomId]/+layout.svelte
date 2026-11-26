<script lang="ts">
	import { getRoomKey } from '#lib/client/secrets.svelte.ts';
	import Cryptext from '#lib/components/Cryptext.svelte';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from '../../../$types';
	import { getRoom } from '../../../api/rooms.remote';

	const { params, children }: LayoutProps = $props();

	const room = $derived(params.roomId ? await getRoom(params.roomId) : null);

	const key = $derived(room ? getRoomKey(room.id) : null);
</script>

{#if room && key}
	<div class="flex">
		<aside>
			<h1><Cryptext encr={room.nameEncrypted} {key} kind="name" /></h1>
			<ul>
				{#each room.topics as topic (topic.id)}
					<a
						href={resolve('/(main)/room/[roomId]/[topicId]', {
							roomId: room.id,
							topicId: topic.id
						})}
						><Cryptext encr={topic.nameEncrypted} {key} kind="name" />
					</a>
				{/each}
			</ul>
		</aside>
		{@render children()}
		<aside>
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
