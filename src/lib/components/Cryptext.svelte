<script lang="ts">
	// import { readCryptoCache, writeCryptoCache } from '#lib/client/cache.ts';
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

<span>
	{#await patientDecrypt(key, encr)}
		Loading...
	{:then text}
		{trimToLimit(kind, text)}
	{/await}
</span>
