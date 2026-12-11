<script lang="ts">
	// Shows who else is typing in the open topic, from live 'typing' events
	import { onLiveEvent } from '#lib/client/live.ts';
	import { getMember } from '#lib/client/state.svelte.ts';
	import type { MaybePendingKey } from '#lib/types.ts';
	import { SvelteMap } from 'svelte/reactivity';
	import Cryptext from './Cryptext.svelte';

	interface Props {
		topicId: string;
		myMembershipId: string;
		key: MaybePendingKey;
	}
	const { topicId, myMembershipId, key }: Props = $props();

	// A notice is sent every few seconds while typing, so forget typists after a bit longer
	const TYPING_TIMEOUT_MS = 5000;

	// Membership id -> timeout that removes it
	const typing = new SvelteMap<string, ReturnType<typeof setTimeout>>();

	$effect(() => {
		const current = topicId;
		const stop = onLiveEvent((event) => {
			if (event.type === 'message' && event.action === 'created') {
				// The message was sent, so they stopped typing. Messages only carry the user id, so
				// clear everyone: anyone still typing sends another notice soon
				if (event.topicId === current) clearAll();
				return;
			}
			if (event.type !== 'typing' || event.topicId !== current || event.membershipId === myMembershipId) return;
			clearTimeout(typing.get(event.membershipId));
			typing.set(
				event.membershipId,
				setTimeout(() => typing.delete(event.membershipId), TYPING_TIMEOUT_MS)
			);
		});
		return () => {
			stop();
			clearAll();
		};
	});

	const clearAll = () => {
		for (const timeout of typing.values()) clearTimeout(timeout);
		typing.clear();
	};

	const typists = $derived([...typing.keys()].map((id) => getMember(id)).filter((member) => member !== undefined));
</script>

<p class="h-5 px-4 text-xs text-muted" aria-live="polite" data-testid="typing">
	{#if typists.length > 3}
		Several people are typing…
	{:else if typists.length > 0}
		{#each typists as member, index (member)}
			{#if index > 0}{index === typists.length - 1 ? ' and ' : ', '}{/if}<span class="text-neutral-300"
				><Cryptext encr={member.nameEncrypted} {key} kind="name" /></span
			>{/each}
		{typists.length === 1 ? 'is' : 'are'} typing…
	{/if}
</p>
