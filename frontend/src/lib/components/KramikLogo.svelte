<script lang="ts">
	interface Props {
		size?: number;
	}
	let { size = 28 }: Props = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 36 36"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	aria-label="Kramik AI Acoustic-K Monogram"
	class="shrink-0"
>
	<rect x="1" y="1" width="34" height="34" rx="4" fill="#121721" stroke="#242E3F" stroke-width="1.5" />
	<path d="M9 8V28" stroke="#F1F5F9" stroke-width="2.5" stroke-linecap="square" />
	<path d="M23 9L12.5 18L23 27" stroke="#00E5C3" stroke-width="2.5" stroke-linecap="square" stroke-linejoin="miter" />
	<path d="M27 13V23" stroke="#00E5C3" stroke-width="1.75" stroke-linecap="round" opacity="0.85" />
	<path d="M30.5 15.5V20.5" stroke="#FFB020" stroke-width="1.75" stroke-linecap="round" />
</svg>
