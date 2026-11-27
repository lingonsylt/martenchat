<script lang="ts">
	import { decryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { getMasterKey, setRoomKey } from '#lib/client/secrets.svelte.ts';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from '../$types';
	import { getMemberships } from './remote';

	let { children }: LayoutProps = $props();

	const memberships = await getMemberships();
	$effect(() => {
		if (memberships && getMasterKey()) {
			const key = getMasterKey();
			if (!key) return;
			for (const membership of memberships) {
				if (!membership.room) {
					console.error('Membership without room detected');
					continue;
				}
				decryptSymmetricKeySymmetrical(key, membership.roomKeyEncrypted).then((key) =>
					setRoomKey(membership.room!.id, key)
				);
			}
		}
	});
</script>

<div class="absolute top-0 left-0 flex h-dvh w-dvh items-stretch justify-stretch">
	<aside class="flex flex-col">
		{#if memberships.length === 0}
			<p>No rooms</p>
		{/if}
		{#each memberships as membership (membership.room?.id)}
			{#if !membership.room}
				<p>broken membership error flizz</p>
			{:else}
				<a href={resolve('/(main)/room/[roomId]', { roomId: membership.room.id })}
					>{membership.room.nameEncrypted}</a
				>
			{/if}
		{/each}
	</aside>
	<div class="flex-1">
		{@render children()}
	</div>
</div>
