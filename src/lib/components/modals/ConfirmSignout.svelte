<script>
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { deleteThisSession } from '../../../routes/api/auth.remote';
</script>

<form {...deleteThisSession} class="flex flex-col">
	<p>Are you sure?</p>
	<div class="flex">
		<button type="button" onclick={closeModal}>Cancel</button>
		<button type="submit">Sign out</button>
	</div>
</form>
