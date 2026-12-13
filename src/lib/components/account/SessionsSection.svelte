<script lang="ts">
	import { thenRefresh } from '#lib/client/refresh.ts';
	import { clearKeys } from '#lib/client/keys.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { LogOut, X } from '@lucide/svelte';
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
			clearKeys();
			await goto(resolve('/auth'));
		}
	};
</script>

<section id="sessions" class="flex scroll-mt-6 flex-col gap-3 border-t border-line py-7 first:border-t-0 first:pt-0">
	<h2 class="section-title">Sessions</h2>
	<ul class="flex flex-col divide-y divide-line rounded-xl bg-card">
		{#each sessions as session (session.id)}
			<li class="flex items-center gap-3 px-3.5 py-2.5 text-sm" data-testid="session">
				<span class="flex-1">
					{describe(session.userAgent)}
					<span class="text-muted">
						· signed in {session.createdAt ? new Date(session.createdAt).toLocaleString() : 'unknown'}
					</span>
					{#if session.current}
						<span class="ml-1 rounded-full bg-success-bg px-2 py-0.5 text-[11px] text-success">this session</span>
					{/if}
				</span>
				{#if !session.current}
					<button
						class="btn-icon hover:text-danger"
						aria-label="Sign out session"
						onclick={() => attempt(() => thenRefresh(deleteOtherSession(session.id), getSessions()), 'Session signed out')}
					>
						<X class="size-4" />
					</button>
				{/if}
			</li>
		{/each}
	</ul>
	<div class="flex flex-wrap gap-2">
		<form {...deleteThisSession} onsubmit={() => clearKeys()}>
			<button class="btn"><LogOut class="size-4 text-muted" /> Sign out</button>
		</form>
		<button class="btn btn-ghost" onclick={signOutEverywhere}>Sign out everywhere</button>
	</div>
</section>
