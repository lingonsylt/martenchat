<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	// Digits-only input shown in segments ("123 456"), input is bound to the bare digits
	interface Props extends Omit<HTMLInputAttributes, 'value'> {
		length: number;
		segments: number;
		input: string;
	}

	let { length, segments, input = $bindable(''), ...rest }: Props = $props();

	const segmentLength = $derived(Math.ceil(length / segments));

	const unformat = (formatted: string) => formatted.replace(/\D/g, '').slice(0, length);

	const format = (text: string) =>
		unformat(text).replace(new RegExp(`(.{${segmentLength}})(?=.)`, 'g'), '$1 ');
</script>

<input
	type="text"
	inputmode="numeric"
	autocomplete="off"
	maxlength={length + segments - 1}
	placeholder={format('0'.repeat(length))}
	{...rest}
	value={format(input)}
	oninput={(e) => {
		input = unformat(e.currentTarget.value);
		e.currentTarget.value = format(input);
	}}
/>
