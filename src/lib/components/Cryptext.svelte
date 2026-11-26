<script lang="ts">
	interface Props {
		key: CryptoKey;
		encr: Uint8Array;
	}
	const { key, text } = $props();
</script>

<span>
	{#await decryptString(key, encr)}
		Loading...
	{:then data}
		<!-- Do something with the data -->
	{/await}
</span>
