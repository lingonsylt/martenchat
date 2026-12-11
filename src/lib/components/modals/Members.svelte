<script lang="ts">
	// The member list, for screens too small for the members sidebar
	import { Users } from '@lucide/svelte';
	import MemberList from '../MemberList.svelte';

	interface Props {
		roomId: string;
	}
	const { roomId }: Props = $props();
</script>

<div class="flex flex-col gap-2">
	<h2 class="section-title"><Users class="size-4 text-accent" /> Members</h2>
	{#if roomId}<MemberList {roomId} />{/if}
</div>
