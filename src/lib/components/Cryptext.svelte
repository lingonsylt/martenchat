<script lang="ts">
	import { patientDecrypt } from '#lib/client/crypto.ts';
	import { trimToLimit, type TextKind } from '#lib/limits.ts';
	import type { MaybePendingKey } from '#lib/types.ts';

	interface Props {
		key: MaybePendingKey;
		encr: Uint8Array;
		kind: TextKind;
	}
	const { key, encr, kind }: Props = $props();
</script>

{#await patientDecrypt(key, encr)}
	<span class="text-neutral-600">…</span>
{:then text}
	<span>{trimToLimit(kind, text)}</span>
{:catch}
	<span class="text-danger italic" title="This text could not be decrypted">undecryptable</span>
{/await}
