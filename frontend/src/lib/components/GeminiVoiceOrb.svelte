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
				amp = 0.35 + 0.25 * Math.sin(t * 2.1);
			} else if (phase === 'LISTENING') {
				amp = 0.22 + 0.14 * Math.sin(t * 1.6);
			} else {
				amp = 0.04;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	const stateText = $derived.by(() => {
		switch (phase) {
			case 'LISTENING':
				return 'Listening';
			case 'THINKING':
				return 'Thinking';
			case 'SPEAKING':
				return 'Speaking';
			case 'PAUSED':
				return 'Paused';
			case 'BARGE_IN':
				return 'Listening';
			default:
				return 'Ready';
		}
	});

	const ringScale = $derived(1 + amp * 0.26);
	const haloOpacity = $derived(phase === 'IDLE' || phase === 'PAUSED' ? 0.22 : 0.45 + amp * 0.4);
</script>

{#if compact}
	<div class="relative flex h-9 w-9 items-center justify-center">
		<span
			class="apple-ease absolute inset-0 rounded-full blur-md"
			style={`background: radial-gradient(circle, #00D2B8 0%, #4285F4 55%, #5E5CE6 100%); opacity: ${haloOpacity}; transform: scale(${ringScale});`}
		></span>
		<span
			class="relative h-6 w-6 rounded-full shadow-inner"
			style="background: radial-gradient(circle at 30% 30%, #00D2B8 0%, #4285F4 52%, #5E5CE6 100%);"
		></span>
	</div>
{:else}
	<div class="flex flex-col items-center gap-2 py-1">
		<div class="relative flex h-16 w-16 items-center justify-center">
			<div
				class="apple-ease absolute inset-0 rounded-full blur-xl"
				style={`background: radial-gradient(circle, #00D2B8 0%, #4285F4 55%, #5E5CE6 100%); opacity: ${haloOpacity}; transform: scale(${ringScale * 1.15});`}
			></div>
			<div
				class="apple-ease orb-breathe relative flex h-12 w-12 items-center justify-center rounded-full"
				style={`background: radial-gradient(circle at 32% 28%, #00D2B8 0%, #4285F4 52%, #5E5CE6 100%); transform: scale(${1 + amp * 0.14});`}
			>
				<div class="h-4 w-4 rounded-full bg-white/30 blur-[1px]"></div>
			</div>
		</div>
		<span class="text-[13px] font-medium text-[var(--ink-secondary)]">{stateText}</span>
	</div>
{/if}
