<script lang="ts">
	import { decryptString } from '#lib/client/crypto.ts';
	import { trimToLimit, type TextKind } from '#lib/limits.ts';

	interface Props {
		key: CryptoKey;
		encr: Uint8Array;
		kind: TextKind;
	}
	const { key, encr, kind }: Props = $props();
</script>

<span>
	{#await decryptString(key, encr)}
		Loading...
	{:then text}
		{trimToLimit(kind, text)}
	{/await}
</span>
