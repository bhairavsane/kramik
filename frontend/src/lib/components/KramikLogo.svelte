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
	<defs>
		<linearGradient id="kramik-spark" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
			<stop offset="0%" stop-color="#4285F4" />
			<stop offset="55%" stop-color="#00D2B8" />
			<stop offset="100%" stop-color="#5E5CE6" />
		</linearGradient>
	</defs>
	<rect width="36" height="36" rx="10" fill="url(#kramik-spark)" fill-opacity="0.16" />
	<rect x="0.5" y="0.5" width="35" height="35" rx="9.5" stroke="url(#kramik-spark)" stroke-opacity="0.45" />
	<path d="M11.5 10V26" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
	<path d="M22.5 10.5L13.5 18L22.5 25.5" stroke="url(#kramik-spark)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
	<circle cx="26" cy="18" r="2.2" fill="#00D2B8" />
</svg>
