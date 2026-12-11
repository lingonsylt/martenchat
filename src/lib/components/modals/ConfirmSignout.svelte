<script>
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { deleteThisSession } from '../../../routes/api/auth.remote';
</script>

<form {...deleteThisSession} class="flex flex-col gap-4">
	<p class="text-sm text-text-muted">Are you sure?</p>
	<div class="flex justify-end gap-2">
		<button type="button" onclick={closeModal} class="btn btn-ghost">Cancel</button>
		<button type="submit" class="btn btn-danger">Sign out</button>
	</div>
</form>
