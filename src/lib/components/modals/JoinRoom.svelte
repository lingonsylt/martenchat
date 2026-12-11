<script lang="ts">
	import {
		encryptPrivateKey,
		exportPublicKey,
		generateAsymmetricKeyPair
	} from '#lib/client/crypto.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import { createUserConnector } from '../../../routes/api/connect.remote';
	import NumericInput from '../NumericInput.svelte';

	let codeInput = $state('');
	let codeDisplay = $state('');

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
	};

	const generateCode = async () => {
		const keyPair = await generateAsymmetricKeyPair();
		const publicKey = await exportPublicKey(keyPair.publicKey);
		console.log('creating connector');
		const privateKeyEncrypted = await encryptPrivateKey(
			await keys.awaitMaster(),
			keyPair.privateKey
		);
		const { code } = await createUserConnector({ publicKey, privateKeyEncrypted });
		console.log('connector created', code);
		codeDisplay = code;
	};
</script>

<div class="flex flex-col gap-4">
	<h2 class="modal-title">Join a room</h2>
	<form onsubmit={handleSubmit} class="flex flex-col gap-3">
		<label class="label">
			Join with code
			<NumericInput length={6} segments={2} bind:input={codeInput} class="input" />
		</label>
		<button type="submit" class="btn btn-primary">Send Join Request</button>
	</form>
	<div class="flex flex-col items-center gap-2 border-t border-border pt-4">
		<button onclick={generateCode} class="btn btn-ghost">Generate Code</button>
		<p class="code-display">{codeDisplay}</p>
	</div>
</div>
