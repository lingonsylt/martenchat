<script lang="ts">
	import { decryptString, roomDecrypt } from '#lib/client/crypto.ts';
	import type { LayoutProps } from '../../../$types';
	import { getRoom } from '../../../api/rooms.remote';

	const { params }: LayoutProps = $props();

	const room = $derived(params.roomId ? await getRoom(params.roomId) : null);
</script>

{#if room}
	<div class="flex">
		<aside>
			{await roomDecryp(room.id, room.nameEncrypted)}
			<ul>
				{room}
			</ul>
		</aside>
	</div>
{:else}
	<p>Loading</p>
{/if}
