<script lang="ts">
	import { getMasterKey } from '#lib/client/keys.svelte.ts';
	import { getAccountAvatar, type Account } from '#lib/client/profile.ts';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Settings } from '@lucide/svelte';
	import Avatar from './Avatar.svelte';
	import Cryptext from './Cryptext.svelte';

	interface Props {
		account: Account & { accountNumber: string };
	}

	const { account }: Props = $props();

	const masterKey = getMasterKey();
	const active = $derived(page.url.pathname === '/account');
</script>

<a
	href={resolve('/(main)/account')}
	class={['flex items-center gap-3 border-t border-line px-4 py-3 transition-colors hover:bg-neutral-900', active && 'bg-neutral-900']}
	data-testid="account-link"
>
	<Avatar avatar={getAccountAvatar(account)} wrappingKey={masterKey} nameEncrypted={account.nameEncrypted} />
	<div class="flex min-w-0 flex-1 flex-col">
		<span class="truncate font-medium"><Cryptext encr={account.nameEncrypted} key={masterKey} kind="name" /></span>
		<span class="font-mono text-xs text-muted">{account.accountNumber.replace(/(\d{4})(?=\d)/g, '$1 ')}</span>
	</div>
	<Settings class={['size-4', active ? 'text-accent' : 'text-muted']} />
</a>
