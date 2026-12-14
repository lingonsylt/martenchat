<script lang="ts">
	// Errors inside the app (like a room that no longer exists) keep the sidebar around
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { CircleAlert } from '@lucide/svelte';
</script>

<div class="panel m-2 ml-0 flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
	<CircleAlert class="size-8 text-danger" />
	<h1 class="text-xl">{page.status}</h1>
	<p class="text-muted">{page.error?.message ?? 'Something went wrong'}</p>
	<a class="btn" href={resolve('/(main)')}>Back to the start</a>
</div>
