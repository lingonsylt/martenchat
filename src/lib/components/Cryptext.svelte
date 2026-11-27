<script lang="ts">
	import { readCryptoCache, writeCryptoCache } from '#lib/client/cache.ts';
	import { decryptString } from '#lib/client/crypto.ts';
	import { trimToLimit, type TextKind } from '#lib/limits.ts';

	interface Props {
		key: CryptoKey;
		encr: Uint8Array;
		kind: TextKind;
	}
	const { key, encr, kind }: Props = $props();

	let decrypted = $state('');

	$effect(() => {
		if (kind === 'name') {
			const cached = readCryptoCache(encr);
			if (cached) {
				decrypted = cached;
				return;
			}
		}
		decryptString(key, encr).then((res) => {
			decrypted = res;
			writeCryptoCache(encr, res);
		});
	});
</script>

<span>
	{#if decrypted}
		{trimToLimit(kind, decrypted)}
	{:else}
		Loading...
	{/if}
</span>
