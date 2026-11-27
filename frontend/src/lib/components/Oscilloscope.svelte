<script lang="ts">
	import { onMount } from 'svelte';
	import type { ConsolePhase } from '$lib/stores/session.svelte';

	interface Props {
		analyser: AnalyserNode | null;
		phase: ConsolePhase;
		rttMs: number;
		pineconeMs: number;
		noiseDb: number;
	}
	let { analyser, phase, rttMs, pineconeMs, noiseDb }: Props = $props();

	let canvasEl: HTMLCanvasElement | undefined = $state();

	onMount(() => {
		let raf = 0;
		const freq = new Uint8Array(64);
		let t = 0;

		const draw = () => {
			if (!canvasEl) return;
			const ctx = canvasEl.getContext('2d');
			if (!ctx) return;

			const dpr = window.devicePixelRatio || 1;
			const w = canvasEl.clientWidth;
			const h = canvasEl.clientHeight;
			if (canvasEl.width !== w * dpr || canvasEl.height !== h * dpr) {
				canvasEl.width = w * dpr;
				canvasEl.height = h * dpr;
			}
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, w, h);

			// Calibrated -40dB / -20dB / 0dB grid ticks
			ctx.strokeStyle = 'rgba(71, 88, 117, 0.25)';
			ctx.lineWidth = 1;
			for (const yRatio of [0.22, 0.5, 0.78]) {
				const y = Math.round(h * yRatio) + 0.5;
				ctx.beginPath();
				ctx.moveTo(42, y);
				ctx.lineTo(w, y);
				ctx.stroke();
			}

			t += 0.08;
			const midY = h * 0.54;
			if (analyser && (phase === 'LISTENING' || phase === 'SPEAKING')) {
				analyser.getByteFrequencyData(freq);
			}

			if (phase === 'SPEAKING') {
				const grad = ctx.createLinearGradient(0, 0, w, 0);
				grad.addColorStop(0, '#3B82F6');
				grad.addColorStop(1, '#00E5C3');
				ctx.strokeStyle = grad;
				ctx.lineWidth = 2;
				ctx.beginPath();
				for (let x = 44; x < w; x += 3) {
					const amp = 10 + 14 * Math.sin(x * 0.04 + t * 1.4);
					const y = midY + Math.sin(x * 0.09 - t * 2) * amp * 0.6;
					if (x === 44) ctx.moveTo(x, y);
					else ctx.lineTo(x, y);
				}
				ctx.stroke();
			} else if (phase === 'LISTENING') {
				const bars = 48;
				const step = (w - 56) / bars;
				ctx.fillStyle = '#00E5C3';
				for (let i = 0; i < bars; i++) {
					const v = analyser ? freq[i % freq.length] / 255 : 0.08 + 0.06 * Math.abs(Math.sin(t + i * 0.4));
					const barH = Math.max(3, v * (h * 0.62));
					ctx.fillRect(46 + i * step, midY - barH / 2, Math.max(2, step - 3), barH);
				}
			} else {
				ctx.strokeStyle = phase === 'BARGE_IN' ? '#FFB020' : phase === 'MUTED' ? '#EF4444' : '#00E5C3';
				ctx.lineWidth = phase === 'BARGE_IN' ? 2 : 1.25;
				ctx.beginPath();
				ctx.moveTo(44, midY);
				ctx.lineTo(w - 8, midY);
				ctx.stroke();
			}

			raf = requestAnimationFrame(draw);
		};

		raf = requestAnimationFrame(draw);
		return () => cancelAnimationFrame(raf);
	});
</script>

<div class="recessed-well relative h-[88px] w-full overflow-hidden">
	<canvas bind:this={canvasEl} class="h-full w-full"></canvas>

	<!-- dB scale ticks -->
	<div class="font-mono-tech pointer-events-none absolute inset-y-1 left-2 flex flex-col justify-between text-[9px] text-[#64748B]">
		<span>0dB</span>
		<span>-20dB</span>
		<span>-40dB</span>
	</div>

	<!-- Top-right hardware telemetry pills -->
	<div class="font-mono-tech pointer-events-none absolute top-1.5 right-2 flex flex-wrap items-center gap-1.5 text-[10px]">
		{#if phase === 'BARGE_IN'}
			<span class="rounded-[3px] border border-[#FFB020] bg-[#FFB020]/20 px-1.5 py-0.5 font-semibold text-[#FFB020]">
				BARGE-IN DETECTED
			</span>
		{/if}
		<span class="rounded-[3px] border border-[#242E3F] bg-[#121721]/90 px-1.5 py-0.5 text-[#00E5C3]">
			RTT {rttMs > 0 ? `${rttMs}ms` : '--'}
		</span>
		<span class="rounded-[3px] border border-[#242E3F] bg-[#121721]/90 px-1.5 py-0.5 text-[#3B82F6]">
			PINECONE {pineconeMs > 0 ? `${pineconeMs}ms` : '--'}
		</span>
		<span class="hidden rounded-[3px] border border-[#242E3F] bg-[#121721]/90 px-1.5 py-0.5 text-[#94A3B8] sm:inline">
			FLOOR {noiseDb}dB · 16kHz PCM
		</span>
	</div>
</div>
