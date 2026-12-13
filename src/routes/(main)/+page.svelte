<script lang="ts">
	import { Lock } from '@lucide/svelte';
</script>

<div class="panel m-2 ml-0 flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
	<div class="flex size-12 items-center justify-center rounded-2xl bg-accent text-2xl font-bold text-on-accent">m</div>
	<p class="text-xl font-semibold tracking-tight">Welcome to mårtenchat</p>
	<p class="max-w-xs text-sm text-muted">Open a room, or use the + on the left to create one or join with a connector.</p>
	<p class="mt-2 flex items-center gap-1.5 text-xs text-muted">
		<Lock class="size-3 text-accent" /> Everything you write is end-to-end encrypted
	</p>
</div>
