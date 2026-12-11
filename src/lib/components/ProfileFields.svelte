<script lang="ts">
	import type { AvatarChoice } from '#lib/client/profile.ts';
	import LimitedInput from './LimitedInput.svelte';

	interface Props {
		name: string;
		avatar: AvatarChoice;
		// Whether the user has a profile avatar that can be copied
		hasProfileAvatar: boolean;
		// Whether there is a current avatar that can be kept (when editing)
		canKeep?: boolean;
		nameLabel?: string;
	}

	let {
		name = $bindable(),
		avatar = $bindable(),
		hasProfileAvatar,
		canKeep = false,
		nameLabel = 'Name in this room'
	}: Props = $props();

	let choice = $state<AvatarChoice['kind']>(avatar.kind);
	let file = $state<File | null>(null);

	$effect(() => {
		if (choice === 'file') {
			if (file) avatar = { kind: 'file', file };
		} else {
			avatar = { kind: choice };
		}
	});
</script>

<label class="flex flex-col gap-1 text-sm">
	{nameLabel}
	<LimitedInput bind:input={name} kind="name" required />
</label>

<fieldset class="flex flex-col gap-1 text-sm">
	<legend class="mb-1">Picture</legend>
	{#if canKeep}
		<label class="flex items-center gap-2">
			<input type="radio" bind:group={choice} value="keep" class="text-accent" />
			Keep current picture
		</label>
	{/if}
	{#if hasProfileAvatar}
		<label class="flex items-center gap-2">
			<input type="radio" bind:group={choice} value="profile" class="text-accent" />
			Use my profile picture
		</label>
	{/if}
	<label class="flex items-center gap-2">
		<input type="radio" bind:group={choice} value="file" class="text-accent" />
		Upload a picture
	</label>
	{#if choice === 'file'}
		<input
			type="file"
			accept="image/*"
			class="ml-6 text-xs file:btn file:mr-2 file:bg-black file:text-white"
			onchange={(e) => (file = e.currentTarget.files?.[0] ?? null)}
		/>
	{/if}
	<label class="flex items-center gap-2">
		<input type="radio" bind:group={choice} value="none" class="text-accent" />
		No picture
	</label>
</fieldset>
