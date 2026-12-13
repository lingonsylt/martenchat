<script lang="ts">
	// The member list, for screens too small for the members sidebar
	import MemberList from '../MemberList.svelte';

	interface Props {
		roomId: string;
	}
	const { roomId }: Props = $props();
</script>

<div class="-mx-2.5 flex flex-col gap-3">
	<h2 class="section-title px-2.5">Members</h2>
	{#if roomId}<MemberList {roomId} />{/if}
</div>
