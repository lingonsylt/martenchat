<script lang="ts">
	import { closeModal } from '#lib/client/modal.svelte.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { trimToLimit } from '#lib/limits.ts';
	import { untrack } from 'svelte';
	import LimitedInput from '../LimitedInput.svelte';

	interface Props {
		title: string;
		label: string;
		currentName: string;
		onSave: (name: string) => Promise<unknown>;
	}
	const { title, label, currentName, onSave }: Props = $props();

	let name = $state(untrack(() => currentName));
	let submitting = $state(false);

	const handleSubmit = async (e: SubmitEvent) => {
		e.preventDefault();
		// Props are gone once the modal closes, so keep a copy
		const save = onSave;
		submitting = true;
		const done = await attempt(async () => {
			const trimmed = trimToLimit('name', name.trim());
			if (!trimmed) throw new Error('Please enter a name');
			await save(trimmed);
			return true;
		}, 'Renamed');
		submitting = false;
		if (done) closeModal();
	};
</script>

<form class="flex flex-col gap-4" onsubmit={handleSubmit}>
	<h2 class="text-lg">{title}</h2>
	<label class="flex flex-col gap-1 text-sm">
		{label}
		<LimitedInput bind:input={name} kind="name" required autofocus />
	</label>
	<button class="btn btn-accent w-fit" disabled={submitting}>Save</button>
</form>
