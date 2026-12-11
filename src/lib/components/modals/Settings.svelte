<script>
	import { openModal } from '#lib/client/modal.svelte.ts';
	import ConfirmSignout from './ConfirmSignout.svelte';
</script>

<div class="flex flex-col gap-3">
	<h2 class="modal-title">Settings</h2>
	<button onclick={() => openModal(ConfirmSignout)} class="btn btn-ghost">Sign out</button>
</div>
