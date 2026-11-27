<script lang="ts">
	import { onMount } from 'svelte';
	import type { ConsolePhase } from '$lib/stores/session.svelte';

	interface Props {
		analyser: AnalyserNode | null;
		phase: ConsolePhase;
		compact?: boolean;
	}
	let { analyser, phase, compact = false }: Props = $props();

	let amp = $state(0);

	onMount(() => {
		let raf = 0;
		const bins = new Uint8Array(32);
		let t = 0;

		const tick = () => {
			t += 0.06;
			if (analyser && (phase === 'LISTENING' || phase === 'SPEAKING')) {
				analyser.getByteFrequencyData(bins);
				let total = 0;
				for (let i = 0; i < bins.length; i++) total += bins[i];
				amp = Math.min(1, total / (bins.length * 140));
			} else if (phase === 'SPEAKING' || phase === 'THINKING') {
				amp = 0.35 + 0.22 * Math.sin(t * 2.0);
			} else if (phase === 'LISTENING') {
				amp = 0.18 + 0.12 * Math.sin(t * 1.5);
			} else {
				amp = 0;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	const stateText = $derived.by(() => {
		if (phase === 'LISTENING' || phase === 'BARGE_IN') return 'Listening';
		if (phase === 'THINKING') return 'Searching manuals';
		if (phase === 'SPEAKING') return 'Speaking';
		if (phase === 'PAUSED') return 'Paused';
		return 'Voice standby';
	});

	const ringScale = $derived(1 + amp * 0.22);
</script>

{#if compact}
	<div class="relative flex h-8 w-8 items-center justify-center">
		<span
			class="absolute inset-0 rounded-full border-2 border-[var(--accent)] opacity-75"
			style={`transform: scale(${ringScale}); transition: transform 120ms var(--ease);`}
		></span>
		<span class="h-4 w-4 rounded-full bg-[var(--accent)]"></span>
	</div>
{:else}
	<div class="flex items-center gap-3.5">
		<div class="relative flex h-12 w-12 shrink-0 items-center justify-center">
			<div
				class="absolute inset-0 rounded-full border-2 border-[var(--accent)]"
				style={`opacity: ${phase === 'IDLE' ? 0.35 : 0.85}; transform: scale(${ringScale}); transition: transform 140ms var(--ease);`}
			></div>
			<div
				class="h-8 w-8 rounded-full border border-[var(--hairline-strong)]"
				style="background: radial-gradient(circle at 35% 32%, var(--surface-alt) 0%, var(--surface) 68%, var(--bg) 100%);"
			></div>
		</div>
		<div class="text-left">
			<div class="text-[14px] font-medium text-[var(--ink)]">{stateText}</div>
			<div class="text-[13px] text-[var(--muted)]">16 kHz voice and manual lookup</div>
		</div>
	</div>
{/if}
