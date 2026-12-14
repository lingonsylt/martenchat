<script lang="ts">
	import {
		desktopNotificationsEnabled,
		desktopNotificationsSupported,
		setDesktopNotifications
	} from '#lib/client/live.ts';
	import { toast } from '#lib/client/toast.svelte.ts';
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

<section id="notifications" class="flex scroll-mt-6 flex-col gap-3 border-t border-line py-7 first:border-t-0 first:pt-0">
	<h2 class="section-title">
		Desktop notifications
		<HelpTip label="About notifications">
			New messages in other topics show up as notices in the corner and as dots next to rooms and topics. Desktop
			notifications also tell you about them while this tab is in the background. They only name the room and
			topic, never the message.
		</HelpTip>
	</h2>
	{#if supported}
		<label class="flex max-w-md cursor-pointer items-center gap-4">
			<span class="flex-1 text-sm text-muted">Only the room and topic are named, never the message.</span>
			<button
				role="switch"
				aria-checked={enabled}
				aria-label="Desktop notifications"
				class={[
					'flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors',
					enabled ? 'justify-end bg-accent' : 'justify-start bg-field-line'
				]}
				onclick={toggle}
			>
				<span class={['size-5 rounded-full shadow-sm', enabled ? 'bg-on-accent' : 'bg-fg']}></span>
			</button>
		</label>
	{:else}
		<p class="text-sm text-muted">This browser does not support desktop notifications.</p>
	{/if}
</section>
