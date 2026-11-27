<script lang="ts">
	interface Props {
		size?: number;
	}
	let { size = 30 }: Props = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 36 36"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	aria-label="Kramik AI"
	class="shrink-0"
>
	<rect width="36" height="36" rx="8" fill="var(--surface-alt)" stroke="var(--hairline-strong)" />
	<path d="M11 10V26" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" />
	<path d="M22.5 10.5L13.5 18L22.5 25.5" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
	<circle cx="26.5" cy="18" r="2" fill="var(--accent)" />
</svg>
