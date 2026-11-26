<script lang="ts">
	// How to type message from db?
	interface Message {
		contentEncrypted: Uint8Array;
	}

	interface Props {
		message: Message;
		key: CryptoKey;
	}

	const { message, key }: Props = $props();
</script>

<article>
	
</article>