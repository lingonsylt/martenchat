<script lang="ts">
	import { trimToLimit, type TextKind } from '#lib/limits.ts';

	interface Props {
		kind: TextKind;
		input: string;
		placeholder?: string;
	}

	let { kind, input = $bindable(''), placeholder = '' }: Props = $props();

	$effect(() => {
		if (input.length > 0) {
			input = trimToLimit(kind, input);
		}
	});
</script>

<input type="text" {placeholder} bind:value={input} />
