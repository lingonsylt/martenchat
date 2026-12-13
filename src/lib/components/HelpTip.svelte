<script lang="ts">
	// A question mark that shows an explanation on hover, focus or tap. The tip is positioned
	// fixed so scrolling containers such as modals do not clip it
	import { CircleQuestionMark } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		label?: string;
		children: Snippet;
	}
	const { label = 'More info', children }: Props = $props();

	const id = $props.id();
	const width = 288;
	let trigger = $state<HTMLButtonElement>();
	let position = $state<{ top: number; left: number } | null>(null);

	const show = () => {
		if (!trigger) return;
		const rect = trigger.getBoundingClientRect();
		position = { top: rect.bottom + 6, left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)) };
	};
	const hide = () => (position = null);
</script>

<svelte:window onscrollcapture={hide} onresize={hide} />

<span class="inline-flex font-normal tracking-normal normal-case">
	<button
		bind:this={trigger}
		type="button"
		class="btn-icon p-0.5"
		aria-label={label}
		aria-describedby={id}
		onmouseenter={show}
		onmouseleave={hide}
		onfocus={show}
		onblur={hide}
		onclick={show}
		onkeydown={(e) => e.key === 'Escape' && hide()}
	>
		<CircleQuestionMark class="size-3.5" />
	</button>
	<span
		{id}
		role="tooltip"
		hidden={!position}
		class="fixed z-50 rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm leading-relaxed text-fg2 shadow-[var(--shadow)]"
		style:width="{width}px"
		style:max-width="calc(100vw - 16px)"
		style:top="{position?.top ?? 0}px"
		style:left="{position?.left ?? 0}px"
	>
		{@render children()}
	</span>
</span>
