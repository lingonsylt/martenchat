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
	import { TriangleAlert } from '@lucide/svelte';
</script>

<svelte:head><title>Account · mårtenchat</title></svelte:head>

<div class="flex min-w-0 flex-1 flex-col overflow-y-auto">
	<header class="border-b border-line px-6 py-4">
		<h1 class="text-xl">Account</h1>
	</header>
	<ProfileSection />
	<InvitesSection />
	<JoinRequestsSection />
	<ConnectorsSection />
	<NotificationsSection />
	<SessionsSection />
	<section class="flex flex-col gap-3 p-6">
		<h2 class="section-title">
			<TriangleAlert class="size-4 text-danger" /> Danger zone
			<HelpTip label="About deleting your account">
				You cannot delete your account while you own rooms. Transfer them to another member in the room settings,
				or delete them.
			</HelpTip>
		</h2>
		<button class="btn btn-danger w-fit" onclick={() => openModal(DeleteAccount)}>Delete account</button>
	</section>
</div>
