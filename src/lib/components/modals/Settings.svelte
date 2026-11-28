<script>
	import { openModal } from '#lib/client/modal.svelte.ts';
	import ConfirmSignout from './ConfirmSignout.svelte';
</script>

<div>
	<button onclick={() => openModal(ConfirmSignout)}>Sign out</button>
</div>
