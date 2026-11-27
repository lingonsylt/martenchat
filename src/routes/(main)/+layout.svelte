<script lang="ts">
	import { decryptSymmetricKeySymmetrical } from '#lib/client/crypto.ts';
	import { getMasterKey, setRoomKey } from '#lib/client/secrets.svelte.ts';
	import ModalHost from '#lib/components/ModalHost.svelte';
	import RoomList from '#lib/components/RoomList.svelte';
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

<div class="fixed inset-x-0 top-0 flex h-dvh items-stretch justify-stretch">
	<aside>
		<RoomList {memberships} />
	</aside>
	<div class="flex-1">
		{@render children()}
	</div>
</div>
<ModalHost />
