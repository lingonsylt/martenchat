<script lang="ts">
	// Universal search, opened with Ctrl+K (or Cmd+K). Searches rooms, topics, actions and the
	// messages decrypted in this browser. Everything is encrypted, so all searching happens here
	import { decryptString } from '#lib/client/crypto.ts';
	import { rawGetRoomKey } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { searchMessages } from '#lib/client/search-index.ts';
	import type { Memberships } from '#lib/types.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Hash, LogIn, MessageSquare, MessageSquareText, Plus, Search, Settings } from '@lucide/svelte';
	import type { Component } from 'svelte';
	import { tick } from 'svelte';
	import CreateRoom from './modals/CreateRoom.svelte';
	import JoinRoom from './modals/JoinRoom.svelte';

	interface Props {
		memberships: Memberships;
	}
	const { memberships }: Props = $props();

	interface Item {
		id: string;
		label: string;
		detail?: string;
		icon: Component<{ class?: string }>;
		group: 'Rooms' | 'Topics' | 'Messages' | 'Actions';
		run: () => unknown;
	}

	let open = $state(false);
	let query = $state('');
	let selected = $state(0);
	let input = $state<HTMLInputElement>();
	let places = $state<Item[]>([]);
	// Decrypted room and topic names, by id, used to describe message results
	let names = $state<Record<string, string>>({});

	const actions: Item[] = [
		{ id: 'account', label: 'Account settings', icon: Settings, group: 'Actions', run: () => goto(resolve('/(main)/account')) },
		{ id: 'create-room', label: 'Create room', icon: Plus, group: 'Actions', run: () => openModal(CreateRoom) },
		{ id: 'join-room', label: 'Join room', icon: LogIn, group: 'Actions', run: () => openModal(JoinRoom) }
	];

	const decryptName = async (roomId: string, encrypted: Uint8Array) => {
		const key = rawGetRoomKey(roomId);
		return key ? decryptString(key, encrypted).catch(() => null) : null;
	};

	// Rooms and topics, decrypted when the search opens
	const loadPlaces = async () => {
		const items: Item[] = [];
		const decrypted: Record<string, string> = {};
		for (const { room } of memberships) {
			if (!room) continue;
			const roomName = await decryptName(room.id, room.nameEncrypted);
			if (roomName === null) continue;
			decrypted[room.id] = roomName;
			items.push({
				id: `room-${room.id}`,
				label: roomName,
				icon: Hash,
				group: 'Rooms',
				run: () => goto(resolve('/(main)/room/[roomId]', { roomId: room.id }))
			});
			for (const topic of room.topics) {
				const topicName = await decryptName(room.id, topic.nameEncrypted);
				if (topicName === null) continue;
				decrypted[topic.id] = topicName;
				items.push({
					id: `topic-${topic.id}`,
					label: topicName,
					detail: roomName,
					icon: MessageSquare,
					group: 'Topics',
					run: () => goto(resolve('/(main)/room/[roomId]/[topicId]', { roomId: room.id, topicId: topic.id }))
				});
			}
		}
		places = items;
		names = decrypted;
	};

	const score = (text: string, needle: string) => {
		const haystack = text.toLowerCase();
		if (haystack.startsWith(needle)) return 3;
		if (haystack.split(/\s+/).some((word) => word.startsWith(needle))) return 2;
		return haystack.includes(needle) ? 1 : 0;
	};

	const results = $derived.by((): Item[] => {
		const needle = query.trim().toLowerCase();
		if (!needle) return [...places.filter((item) => item.group === 'Rooms'), ...actions];

		const matching = [...places, ...actions]
			.map((item) => ({ item, score: score(item.label, needle) }))
			.filter(({ score }) => score > 0)
			.sort((a, b) => b.score - a.score)
			.map(({ item }) => item);

		const messages: Item[] = searchMessages(needle).map((message) => ({
			id: `message-${message.id}`,
			label: message.text.length > 120 ? `${message.text.slice(0, 120)}…` : message.text,
			detail: [names[message.topicId], names[message.roomId]].filter(Boolean).join(' · '),
			icon: MessageSquareText,
			group: 'Messages',
			run: () => {
				const topic = resolve('/(main)/room/[roomId]/[topicId]', { roomId: message.roomId, topicId: message.topicId });
				// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above, plus a hash
				return goto(`${topic}#message-${message.id}`);
			}
		}));

		// Grouped in a fixed order, so keyboard selection follows the visual order
		const order = ['Rooms', 'Topics', 'Messages', 'Actions'] as const;
		const all = [...matching, ...messages];
		return order.flatMap((group) => all.filter((item) => item.group === group));
	});

	$effect(() => {
		void query;
		selected = 0;
	});

	const show = async () => {
		open = true;
		query = '';
		await tick();
		input?.focus();
		await loadPlaces();
	};

	const hide = () => (open = false);

	const choose = (item: Item | undefined) => {
		if (!item) return;
		hide();
		item.run();
	};

	const onWindowKeydown = (e: KeyboardEvent) => {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			if (open) hide();
			else show();
		}
	};

	const onInputKeydown = (e: KeyboardEvent) => {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			selected = Math.min(selected + 1, results.length - 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			selected = Math.max(selected - 1, 0);
		} else if (e.key === 'Enter') {
			e.preventDefault();
			choose(results[selected]);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			hide();
		}
	};

	// Keep the selected result in view
	$effect(() => {
		document.getElementById(`search-result-${selected}`)?.scrollIntoView({ block: 'nearest' });
	});

	export { show };
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="fixed inset-0 z-40 flex items-start justify-center bg-black/70 pt-[12vh]" onclick={hide}>
		<div
			class="flex max-h-[70vh] w-[36rem] max-w-[calc(100vw-2rem)] flex-col rounded border border-neutral-500 bg-black shadow-2xl"
			role="dialog"
			aria-modal="true"
			aria-label="Search"
			tabindex="-1"
			onclick={(e) => e.stopPropagation()}
		>
			<div class="flex items-center gap-2 border-b border-line px-3">
				<Search class="size-4 shrink-0 text-accent" />
				<input
					bind:this={input}
					bind:value={query}
					onkeydown={onInputKeydown}
					class="w-full border-0 bg-transparent px-0 py-3 outline-none focus:ring-0"
					placeholder="Search rooms, topics, messages and actions"
					aria-label="Search"
					role="combobox"
					aria-expanded="true"
					aria-controls="search-results"
					aria-activedescendant={results.length ? `search-result-${selected}` : undefined}
				/>
				<kbd class="rounded border border-line px-1.5 text-xs text-muted">Esc</kbd>
			</div>
			<ul id="search-results" class="min-h-0 flex-1 overflow-y-auto py-1" role="listbox" aria-label="Results">
				{#each results as item, index (item.id)}
					{#if index === 0 || results[index - 1].group !== item.group}
						<li class="px-3 pt-2 pb-1 text-xs tracking-wide text-muted uppercase" role="presentation">{item.group}</li>
					{/if}
					<li
						id="search-result-{index}"
						role="option"
						aria-selected={index === selected}
						class={['mx-1 flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm', index === selected && 'bg-neutral-800']}
						onmousemove={() => (selected = index)}
						onclick={() => choose(item)}
						data-testid="search-result"
					>
						<item.icon class="size-4 shrink-0 text-accent" />
						<span class="min-w-0 flex-1 truncate">{item.label}</span>
						{#if item.detail}<span class="max-w-[40%] shrink-0 truncate text-xs text-muted">{item.detail}</span>{/if}
					</li>
				{:else}
					<li class="px-3 py-6 text-center text-sm text-muted">Nothing found</li>
				{/each}
			</ul>
			<p class="border-t border-line px-3 py-2 text-xs text-muted">
				Messages are end-to-end encrypted, so only messages already opened in this browser can be found.
			</p>
		</div>
	</div>
{/if}
