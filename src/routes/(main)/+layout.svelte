<script lang="ts">
	import { decryptSymmetrical } from '#lib/client/crypto.ts';
	import { secrets } from '#lib/client/secrets.svelte.ts';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from '../$types';
	import { getMemberships } from './remote';

	let { children }: LayoutProps = $props();

	const memberships = await getMemberships();
	$effect(() => {
		if (memberships && secrets.masterKey) {
			for (const membership of memberships) {
				const roomKey = decryptSymmetrical(secrets.masterKey, membership.roomKeyEncrypted)
			}
		}
	})
</script>

<aside class="flex flex-col">
	{#each memberships as membership (membership.room?.id)}
		{#if !membership.room}
			<p>broken membership error flizz</p>
		{:else}
			<a href={resolve('/(main)')}>{membership.room.nameEncrypted}</a>
		{/if}
	{/each}
</aside>
{@render children()}
