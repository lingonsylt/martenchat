<script lang="ts">
	// The initials of a room's (encrypted) name on a soft color picked from the room id
	import { patientDecrypt } from '#lib/client/crypto.ts';
	import { initialsOf, tintOf } from '#lib/client/tint.ts';
	import type { MaybePendingKey } from '#lib/types.ts';

	interface Props {
		roomId: string;
		nameEncrypted: Uint8Array;
		key: MaybePendingKey;
		active?: boolean;
	}
	const { roomId, nameEncrypted, key, active = false }: Props = $props();

	const initials = $derived(patientDecrypt(key, nameEncrypted).then(initialsOf));
</script>

<span
	class={[
		'flex size-10 shrink-0 items-center justify-center text-[13px] font-semibold transition-[border-radius]',
		active ? 'rounded-xl' : 'rounded-full group-hover:rounded-xl',
		tintOf(roomId)
	]}
	aria-hidden="true"
>
	{#await initials}…{:then letters}{letters}{:catch}?{/await}
</span>
