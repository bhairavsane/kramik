<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		className?: string;
		children: Snippet;
	}
	let { className = '', children }: Props = $props();
</script>

<div class={`relative rounded-[4px] border border-[#242E3F] bg-[#121721] ${className}`}>
	{#each ['top-1.5 left-1.5', 'top-1.5 right-1.5', 'bottom-1.5 left-1.5', 'bottom-1.5 right-1.5'] as pos}
		<svg
			width="6"
			height="6"
			viewBox="0 0 6 6"
			class={`pointer-events-none absolute ${pos} text-[#475875]`}
			aria-hidden="true"
		>
			<path d="M3 0V6M0 3H6" stroke="currentColor" stroke-width="1" />
		</svg>
	{/each}
	{@render children()}
</div>
