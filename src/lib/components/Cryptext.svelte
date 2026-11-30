<script lang="ts">
	// import { readCryptoCache, writeCryptoCache } from '#lib/client/cache.ts';
	import { patientDecrypt } from '#lib/client/crypto.ts';
	import { expectedLength, trimToLimit, type TextKind } from '#lib/limits.ts';

	interface Props {
		key: CryptoKey | Promise<CryptoKey> | null;
		encr: Uint8Array;
		kind: TextKind;
	}
	const { key, encr, kind }: Props = $props();

	const placeholder = $derived('X'.repeat(expectedLength(encr)));
</script>

<span>
	{#if !key}
		{placeholder}
	{:else}
		{#await patientDecrypt(key, encr)}
			{placeholder}
		{:then text}
			{trimToLimit(kind, text)}
		{/await}
	{/if}
</span>
