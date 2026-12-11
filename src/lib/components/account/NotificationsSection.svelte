<script lang="ts">
	import {
		desktopNotificationsEnabled,
		desktopNotificationsSupported,
		setDesktopNotifications
	} from '#lib/client/live.ts';
	import { toast } from '#lib/client/toast.svelte.ts';
	import { Bell } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import HelpTip from '../HelpTip.svelte';

	// Notification permissions only exist in the browser
	let supported = $state(false);
	let enabled = $state(false);
	onMount(() => {
		supported = desktopNotificationsSupported();
		enabled = desktopNotificationsEnabled();
	});

	const toggle = async () => {
		const changed = await setDesktopNotifications(!enabled);
		if (!changed) {
			toast('Notifications are blocked for this site in your browser settings', 'error');
			return;
		}
		enabled = desktopNotificationsEnabled();
	};
</script>

<section class="flex flex-col gap-3 border-b border-line p-6">
	<h2 class="section-title">
		<Bell class="size-4 text-accent" /> Notifications
		<HelpTip label="About notifications">
			New messages in other topics show up as notices in the corner and as dots next to rooms and topics. Desktop
			notifications also tell you about them while this tab is in the background. They only name the room and
			topic, never the message.
		</HelpTip>
	</h2>
	{#if supported}
		<button class="btn w-fit" onclick={toggle} aria-pressed={enabled}>
			<Bell class={['size-4', enabled ? 'text-success' : 'text-muted']} />
			{enabled ? 'Desktop notifications on' : 'Turn on desktop notifications'}
		</button>
	{:else}
		<p class="text-sm text-muted">This browser does not support desktop notifications.</p>
	{/if}
</section>
