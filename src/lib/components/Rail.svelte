<script lang="ts">
	// The narrow column on the left: rooms as icons, then search, the theme and the account
	import { getMasterKey, getRoomKey } from '#lib/client/keys.svelte.ts';
	import { openModal } from '#lib/client/modal.svelte.ts';
	import { getAccountAvatar, type Account } from '#lib/client/profile.ts';
	import { getTheme, toggleTheme } from '#lib/client/theme.svelte.ts';
	import { isRoomUnread } from '#lib/client/unread.svelte.ts';
	import type { Memberships } from '#lib/types.ts';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { LogIn, Mail, Moon, Plus, Search, Sun } from '@lucide/svelte';
	import { getInvites } from '../../routes/api/account.remote';
	import Avatar from './Avatar.svelte';
	import Cryptext from './Cryptext.svelte';
	import RoomIcon from './RoomIcon.svelte';
	import CreateRoom from './modals/CreateRoom.svelte';
	import JoinRoom from './modals/JoinRoom.svelte';

	interface Props {
		memberships: Memberships;
		account: Account & { accountNumber: string };
		onSearch: () => void;
		class?: string;
	}

	const { memberships, account, onSearch, class: className = '' }: Props = $props();

	const invites = $derived(await getInvites());
	const masterKey = getMasterKey();
	const onAccount = $derived(page.url.pathname === '/account');

	let menuOpen = $state(false);
	let menu = $state<HTMLElement>();

	const pick = (component: typeof CreateRoom | typeof JoinRoom) => {
		menuOpen = false;
		openModal(component);
	};

	// Close the menu on a click elsewhere or Escape
	const onWindowClick = (e: MouseEvent) => {
		if (menuOpen && menu && !menu.contains(e.target as Node)) menuOpen = false;
	};
	const onWindowKeydown = (e: KeyboardEvent) => {
		if (menuOpen && e.key === 'Escape') menuOpen = false;
	};

	const themeLabel = $derived(getTheme() === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
</script>

<svelte:window onclick={onWindowClick} onkeydown={onWindowKeydown} />

<div class={['flex w-[4.5rem] shrink-0 flex-col items-center gap-2 py-4', className]}>
	<a
		href={resolve('/(main)')}
		class="mb-1 flex size-10 items-center justify-center rounded-xl bg-accent text-lg font-bold text-on-accent"
		aria-label="mårtenchat home"
	>
		m
	</a>
	<span class="mb-1 h-px w-6 bg-line" aria-hidden="true"></span>

	<nav class="flex min-h-0 flex-col items-center gap-2 overflow-y-auto px-4 py-1" aria-label="Rooms">
		{#each memberships as membership (membership.room?.id)}
			{@const room = membership.room}
			{#if room}
				{@const active = page.params.roomId === room.id}
				<a
					href={resolve('/(main)/room/[roomId]', { roomId: room.id })}
					class="group relative flex"
					aria-current={active ? 'page' : undefined}
				>
					<span
						class={[
							'absolute top-1/2 -left-4 w-1 -translate-y-1/2 rounded-r bg-fg transition-all',
							active ? 'h-6' : 'h-0 group-hover:h-3'
						]}
						aria-hidden="true"
					></span>
					<RoomIcon roomId={room.id} nameEncrypted={room.nameEncrypted} key={getRoomKey(room.id)} {active} />
					<span class="sr-only"><Cryptext encr={room.nameEncrypted} key={getRoomKey(room.id)} kind="name" /></span>
					{#if isRoomUnread({ topics: room.topics.filter((t) => t.id !== page.params.topicId) })}
						<span
							class="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-rail bg-accent"
							title="Unread messages"
							data-testid="unread"
						></span>
					{/if}
				</a>
			{/if}
		{/each}
	</nav>

	{#if invites.length > 0}
		<a
			href={resolve('/(main)/account#invites')}
			class="rail-button relative text-warn hover:text-warn"
			title="Pending invites"
			data-testid="invites-link"
		>
			<Mail class="size-[18px]" />
			<span class="sr-only">{invites.length} pending invite{invites.length === 1 ? '' : 's'}</span>
			<span class="badge absolute -top-1 -right-1 border-2 border-rail bg-warn" aria-hidden="true">{invites.length}</span>
		</a>
	{/if}

	<div class="relative" bind:this={menu}>
		<button
			class="rail-button border-[1.5px] border-dashed border-faint"
			aria-label="Create or join a room"
			title="Create or join a room"
			aria-expanded={menuOpen}
			aria-haspopup="menu"
			onclick={() => (menuOpen = !menuOpen)}
		>
			<Plus class="size-5" />
		</button>
		{#if menuOpen}
			<div
				class="absolute top-0 left-full z-30 ml-2 flex w-44 flex-col rounded-xl border border-line bg-card p-1 shadow-[var(--shadow)]"
				role="menu"
			>
				<button class="nav-link text-sm" role="menuitem" onclick={() => pick(CreateRoom)}>
					<Plus class="size-4 text-muted" /> Create room
				</button>
				<button class="nav-link text-sm" role="menuitem" onclick={() => pick(JoinRoom)}>
					<LogIn class="size-4 text-muted" /> Join room
				</button>
			</div>
		{/if}
	</div>

	<div class="flex-1"></div>

	<button class="rail-button" aria-label="Search" title="Search" onclick={onSearch}>
		<Search class="size-[18px]" />
	</button>
	<button class="rail-button" aria-label={themeLabel} title={themeLabel} onclick={toggleTheme}>
		{#if getTheme() === 'light'}<Moon class="size-[18px]" />{:else}<Sun class="size-[18px]" />{/if}
	</button>
	<a
		href={resolve('/(main)/account')}
		class={['relative mt-1 flex rounded-full', onAccount && 'ring-2 ring-fg ring-offset-2 ring-offset-rail']}
		title="Account"
		aria-current={onAccount ? 'page' : undefined}
		data-testid="account-link"
	>
		<Avatar avatar={getAccountAvatar(account)} wrappingKey={masterKey} nameEncrypted={account.nameEncrypted} />
		<span class="sr-only">Account: <Cryptext encr={account.nameEncrypted} key={masterKey} kind="name" /></span>
	</a>
</div>
