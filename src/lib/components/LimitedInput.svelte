<script lang="ts">
	import { trimToLimit, type TextKind } from '#lib/limits.ts';
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		kind: TextKind;
		input: string;
	}

	let { kind, input = $bindable(), ...rest }: Props = $props();

	let inputElement: HTMLInputElement;
	export const focus = () => inputElement.focus();

	$effect(() => {
		if (input.length > 0) {
			input = trimToLimit(kind, input);
		}
	});
</script>

<input type="text" bind:this={inputElement} bind:value={input} {...rest} />
