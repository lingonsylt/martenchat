<script lang="ts">
	import { decryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { secrets } from '#lib/client/secrets.svelte.ts';
	import { resolve } from '$app/paths';
	import type { UUID } from 'crypto';
	import type { LayoutProps } from '../$types';
	import { getMemberships } from './remote';

	let { children }: LayoutProps = $props();

	const memberships = await getMemberships();
	$effect(() => {
		if (memberships && secrets.masterKey) {
			for (const membership of memberships) {
				if (!membership.room) console.error('Membership without room detected');
				decryptSymmetricKeySymmetrical(secrets.masterKey, membership.roomKeyEncrypted).then(
					(key) => (secrets.roomKeys[membership.room!.id] = key)
				);
			}
		}
	});
</script>

<div class="absolute top-0 left-0 flex h-dvh w-dvh items-stretch justify-stretch">
	<aside class="flex flex-col bg-mist-900">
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
