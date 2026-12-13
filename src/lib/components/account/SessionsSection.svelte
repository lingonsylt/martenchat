<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { keys } from '#lib/client/keys.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { LogOut, MonitorSmartphone, X } from '@lucide/svelte';
	import { getSessions } from '../../../routes/api/account.remote';
	import { deleteAllSessions, deleteOtherSession, deleteThisSession } from '../../../routes/api/auth.remote';

	const sessions = $derived(await getSessions());

	const describe = (userAgent: string) => {
		const browser = /Firefox|Edg|Chrome|Safari/.exec(userAgent)?.[0]?.replace('Edg', 'Edge') ?? 'Browser';
		const os = /Windows|Android|iPhone|iPad|Mac OS|Linux/.exec(userAgent)?.[0]?.replace('Mac OS', 'macOS') ?? '';
		return os ? `${browser} on ${os}` : browser;
	};

	const signOutEverywhere = async () => {
		if (!confirm('Sign out of all sessions, including this one?')) return;
		const done = await attempt(async () => {
			await deleteAllSessions();
			return true;
		});
		if (done) {
			keys.clearKeys();
			await goto(resolve('/auth'));
		}
	};
</script>

<section class="flex flex-col gap-3 border-b border-line p-6">
	<h2 class="section-title"><MonitorSmartphone class="size-4 text-accent" /> Sessions</h2>
	<ul class="flex flex-col divide-y divide-line rounded border border-line">
		{#each sessions as session (session.id)}
			<li class="flex items-center gap-3 px-3 py-2 text-sm" data-testid="session">
				<span class="flex-1">
					{describe(session.userAgent)}
					<span class="text-muted">
						· signed in {session.createdAt ? new Date(session.createdAt).toLocaleString() : 'unknown'}
					</span>
					{#if session.current}
						<span class="ml-1 rounded border border-success px-1.5 text-xs text-success">this session</span>
					{/if}
				</span>
				{#if !session.current}
					<button
						class="btn-icon"
						aria-label="Sign out session"
						onclick={() => attempt(() => thenRefresh(deleteOtherSession(session.id), getSessions()), 'Session signed out')}
					>
						<X class="size-4 text-danger" />
					</button>
				{/if}
			</li>
		{/each}
	</ul>
	<div class="flex flex-wrap gap-2">
		<form {...deleteThisSession} onsubmit={() => keys.clearKeys()}>
			<button class="btn"><LogOut class="size-4 text-accent" /> Sign out</button>
		</form>
		<button class="btn btn-danger" onclick={signOutEverywhere}>Sign out everywhere</button>
	</div>
</section>
