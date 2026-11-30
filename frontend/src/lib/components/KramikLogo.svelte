<script lang="ts">
	import { fieldSession } from '$lib/stores/session.svelte';

	interface Props {
		size?: number;
		variant?: 'badge' | 'mark' | 'wordmark';
	}
	let { size = 30, variant = 'badge' }: Props = $props();

	const isLight = $derived(fieldSession.theme === 'light');
	const wordmarkWidth = $derived(Math.round(size * (957.6 / 221.41)));
</script>

{#if variant === 'wordmark'}
	<img
		src={isLight ? '/brand/kramik-logo-light.svg' : '/brand/kramik-logo-dark.svg'}
		width={wordmarkWidth}
		height={size}
		alt="Kramik AI"
		class="shrink-0 select-none"
		style={`height: ${size}px; width: auto;`}
	/>
{:else if variant === 'mark'}
	<svg
		width={size}
		height={size}
		viewBox="0 0 512 512"
		fill="none"
		xmlns="http://www.w3.org/2000/svg"
		role="img"
		aria-label="Kramik AI"
		class="shrink-0"
	>
		<path
			fill={isLight ? '#0B1C2C' : '#FFFFFF'}
			d="M136.94 429.68 L136.17 426.64 L136.17 84.91 C136.47 83.97 136.77 83.03 137.07 82.09 L203.47 81.92 L206.54 82.65 L206.42 259.05 C199.72 272.23 184.75 281.55 183.20 297.03 C184.51 313.67 200.36 324.10 206.61 338.66 L206.75 426.10 L206.22 429.19 C205.25 429.47 204.28 429.74 203.31 430.02 L136.94 429.68 Z M391.19 430.08 C363.74 429.46 336.04 430.69 308.73 429.51 L304.50 424.66 L220.49 304.51 C220.04 302.41 218.66 300.51 219.11 298.26 L220.43 293.60 C248.26 258.62 276.65 224.05 305.15 189.61 L308.21 188.82 L385.91 188.79 C386.83 189.11 387.76 189.43 388.69 189.75 L298.28 297.39 C297.88 298.30 297.47 299.21 297.07 300.12 C328.31 342.62 359.34 385.26 391.11 427.38 C391.14 428.28 429.18 391.19 430.08 Z"
		/>
	</svg>
{:else}
	<svg
		width={size}
		height={size}
		viewBox="0 0 64 64"
		fill="none"
		xmlns="http://www.w3.org/2000/svg"
		role="img"
		aria-label="Kramik AI"
		class="shrink-0"
	>
		<rect
			x="1"
			y="1"
			width="62"
			height="62"
			rx="14"
			fill={isLight ? '#FFFFFF' : '#0B1C2C'}
			stroke="var(--hairline-strong)"
			stroke-width="2"
		/>
		<path
			fill={isLight ? '#0B1C2C' : '#FFFFFF'}
			d="M18.52 51.79 L18.43 51.45 L18.43 12.50 C18.46 12.39 18.50 12.29 18.53 12.18 L26.10 12.16 L26.45 12.24 L26.43 32.35 C25.67 33.85 23.96 34.91 23.79 36.68 C23.94 38.57 25.74 39.76 26.46 41.42 L26.47 51.39 L26.41 51.74 C26.30 51.77 26.19 51.80 26.08 51.83 L18.52 51.79 Z M47.49 51.84 C44.36 51.77 41.21 51.91 38.09 51.78 L37.61 51.22 L28.04 37.53 C27.99 37.29 27.83 37.07 27.88 36.82 L28.03 36.29 C31.20 32.30 34.44 28.36 37.69 24.43 L38.03 24.34 L46.89 24.34 C47.00 24.38 47.10 24.41 47.21 24.45 L36.90 36.72 C36.86 36.82 36.81 36.92 36.77 37.03 C40.33 41.87 43.86 46.73 47.48 51.53 C47.49 51.63 47.49 51.74 47.49 51.84 Z"
		/>
	</svg>
{/if}
