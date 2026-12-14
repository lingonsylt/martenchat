<script lang="ts">
	import { openModal } from '#lib/client/modal.svelte.ts';
	import ConnectorsSection from '#lib/components/account/ConnectorsSection.svelte';
	import InvitesSection from '#lib/components/account/InvitesSection.svelte';
	import JoinRequestsSection from '#lib/components/account/JoinRequestsSection.svelte';
	import NotificationsSection from '#lib/components/account/NotificationsSection.svelte';
	import ProfileSection from '#lib/components/account/ProfileSection.svelte';
	import SessionsSection from '#lib/components/account/SessionsSection.svelte';
	import HelpTip from '#lib/components/HelpTip.svelte';
	import DeleteAccount from '#lib/components/modals/DeleteAccount.svelte';
	import Cryptext from '#lib/components/Cryptext.svelte';
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { getAccountData, getInvites } from '../../api/account.remote';

	const account = $derived(await getAccountData());
	const invites = $derived(await getInvites());
	const masterKey = getMasterKey();

	const sections = [
		{ id: 'profile', label: 'Profile' },
		{ id: 'invites', label: 'Invites' },
		{ id: 'connectors', label: 'Connectors' },
		{ id: 'notifications', label: 'Notifications' },
		{ id: 'sessions', label: 'Sessions' }
	];
</script>

<svelte:head><title>Account · mårtenchat</title></svelte:head>

<aside class="hidden w-60 shrink-0 flex-col md:flex">
	<header class="px-5 pt-5 pb-1">
		<h1 class="text-[17px] tracking-tight">Account</h1>
		<p class="mt-0.5 truncate text-xs text-muted"><Cryptext encr={account.nameEncrypted} key={masterKey} kind="name" /></p>
	</header>
	<nav class="flex flex-col gap-0.5 px-2.5 py-4" aria-label="Account sections">
		{#each sections as section (section.id)}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- in-page anchor -->
			<a href="#{section.id}" class="nav-link text-sm">
				{section.label}
				{#if section.id === 'invites' && invites.length > 0}<span class="badge ml-auto">{invites.length}</span>{/if}
			</a>
		{/each}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- in-page anchor -->
		<a href="#delete-account" class="nav-link text-sm text-danger hover:text-danger">Delete account</a>
	</nav>
</aside>

<div class="panel m-2 ml-0 min-w-0 flex-1 overflow-y-auto">
	<div class="flex max-w-2xl flex-col px-5 py-7 md:px-12 md:py-9">
		<h1 class="mb-6 text-xl tracking-tight md:hidden">Account</h1>
		<!-- A wrapper, so the first section has no line above it -->
		<div>
			<ProfileSection />
			<InvitesSection />
			<JoinRequestsSection />
			<ConnectorsSection />
			<NotificationsSection />
			<SessionsSection />
			<section id="delete-account" class="flex scroll-mt-6 flex-wrap items-center gap-4 border-t border-line py-7">
				<div class="flex-1">
					<h2 class="section-title">
						Delete account
						<HelpTip label="About deleting your account">
							You cannot delete your account while you own rooms. Transfer them to another member in the room
							settings, or delete them.
						</HelpTip>
					</h2>
					<p class="mt-1 text-sm text-muted">This removes your account and your room profiles for good.</p>
				</div>
				<button class="btn btn-danger" onclick={() => openModal(DeleteAccount)}>Delete account</button>
			</section>
		</div>
	</div>
</div>
