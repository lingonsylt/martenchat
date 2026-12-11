<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		length: number;
		segments: number;
		input: string;
	}

	let { length, segments, input = $bindable(''), placeholder: _p, ...rest }: Props = $props();

	const segmentLength = $derived(Math.round(length / segments));
	const formattedLength = $derived(length + segments - 1);

	const format = (unformatted: string) => {
		const digits = unformatted.replace(/\D/g, '').slice(0, length);
		return digits.replace(new RegExp(`(.{${segmentLength}})(?=.+)`, 'g'), '$1 ');
	};

	const unformat = (formatted: string) => formatted.replace(/\D/g, '').slice(0, length);

	let rawInput = $state(format(input));

	$effect(() => {
		if (rawInput === '') return;
		rawInput = format(rawInput);
		input = unformat(rawInput);
	});
</script>

<input
	inputmode="numeric"
	autocomplete="off"
	maxlength={formattedLength}
	bind:value={rawInput}
	{...rest}
	placeholder={format('0'.repeat(length))}
/>
