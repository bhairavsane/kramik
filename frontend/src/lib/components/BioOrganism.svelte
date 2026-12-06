<script lang="ts">
	import { onMount } from 'svelte';
	import type { AudioMetrics } from '$lib/audio/audio-telemetry';
	import type { OrganismState, ThemeMode } from '$lib/stores/session.svelte';
	import { OrganismPhysics } from '$lib/organism/spring-physics';

	interface Props {
		state: OrganismState;
		getAudioMetrics: () => AudioMetrics;
		hasLiveTTS: () => boolean;
		theme: ThemeMode;
		compact?: boolean;
	}
	let { state: orgState, getAudioMetrics, hasLiveTTS, theme, compact = false }: Props = $props();

	let canvasEl: HTMLCanvasElement | undefined = $state();

	interface WaveStrand {
		freqA: number;
		freqB: number;
		speedA: number;
		speedB: number;
		phaseOffset: number;
		ampScale: number;
		lineWidth: number;
		baseAlpha: number;
		bandWeight: 'low' | 'mid' | 'high' | 'mix';
	}

	const STRANDS: WaveStrand[] = [
		{ freqA: 1.5, freqB: 3.2, speedA: 1.35, speedB: -0.85, phaseOffset: 0.0, ampScale: 1.0, lineWidth: 1.5, baseAlpha: 0.88, bandWeight: 'mix' },
		{ freqA: 2.1, freqB: 4.1, speedA: -1.15, speedB: 1.45, phaseOffset: 1.1, ampScale: 0.82, lineWidth: 1.25, baseAlpha: 0.68, bandWeight: 'low' },
		{ freqA: 2.8, freqB: 5.3, speedA: 1.65, speedB: 0.95, phaseOffset: 2.4, ampScale: 0.64, lineWidth: 1.1, baseAlpha: 0.54, bandWeight: 'mid' },
		{ freqA: 1.2, freqB: 2.6, speedA: -0.9, speedB: -1.3, phaseOffset: 3.7, ampScale: -0.76, lineWidth: 1.2, baseAlpha: 0.62, bandWeight: 'high' },
		{ freqA: 3.4, freqB: 6.2, speedA: 1.9, speedB: -1.4, phaseOffset: 4.9, ampScale: 0.45, lineWidth: 0.95, baseAlpha: 0.38, bandWeight: 'mix' }
	];

	onMount(() => {
		if (!canvasEl) return;
		const physics = new OrganismPhysics();
		let raf = 0;
		let prevMs = performance.now();

		const renderWave = (nowMs: number) => {
			const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
			prevMs = nowMs;
			const timeSec = nowMs / 1000;

			physics.update(dt, orgState, getAudioMetrics(), hasLiveTTS(), timeSec);

			if (canvasEl) {
				const dpr = Math.min(2, window.devicePixelRatio || 1);
				const w = canvasEl.clientWidth || 340;
				const h = canvasEl.clientHeight || 110;
				const targetW = Math.round(w * dpr);
				const targetH = Math.round(h * dpr);
				if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
					canvasEl.width = targetW;
					canvasEl.height = targetH;
				}

				const ctx = canvasEl.getContext('2d');
				if (ctx) {
					ctx.save();
					ctx.scale(dpr, dpr);
					ctx.clearRect(0, 0, w, h);

					const isLight = theme === 'light';
					const amber = physics.amberHighlight.value;
					const rms = physics.rms.value;
					const low = physics.low.value;
					const mid = physics.mid.value;
					const high = physics.high.value;
					const onset = physics.onset.value;

					const cy = h * 0.5;
					const padX = Math.max(18, w * 0.06);
					const spanW = w - padX * 2;

					const ttsActive = hasLiveTTS();

					// Stay completely still on the horizon line when silent/dormant;
					// animate strictly in response to real mic audio or live Gemini TTS playback.
					let activeBoost = 0;
					if (orgState === 'listening') {
						const voiceLevel = Math.max(0, rms - 0.012);
						activeBoost = voiceLevel * 2.4 + onset * 0.65;
					} else if (orgState === 'responding' && ttsActive) {
						const ttsLevel = Math.max(0, rms - 0.008);
						activeBoost = ttsLevel * 2.4 + onset * 0.55;
					} else if (orgState === 'interrupted') {
						activeBoost = amber * 0.48;
					}

					const maxAmp = Math.min(h * 0.44, (compact ? 26 : 38) * Math.min(1.35, activeBoost));

					// Soft ambient center glow behind the harmonic spindle
					const glowGrad = ctx.createRadialGradient(w * 0.5, cy, 2, w * 0.5, cy, spanW * 0.42);
					if (amber > 0.35) {
						glowGrad.addColorStop(0, `rgba(217, 166, 90, ${0.18 * amber})`);
					} else if (isLight) {
						glowGrad.addColorStop(0, `rgba(14, 123, 140, ${0.1 + rms * 0.14})`);
					} else {
						glowGrad.addColorStop(0, `rgba(145, 217, 242, ${0.12 + rms * 0.18})`);
					}
					glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
					ctx.fillStyle = glowGrad;
					ctx.fillRect(0, 0, w, h);

					// Central quiet horizon thread (spindle axis)
					const axisGrad = ctx.createLinearGradient(padX, cy, padX + spanW, cy);
					const baseRgb = amber > 0.35 ? '217, 166, 90' : isLight ? '14, 123, 140' : '229, 235, 237';
					axisGrad.addColorStop(0, `rgba(${baseRgb}, 0.0)`);
					axisGrad.addColorStop(0.15, `rgba(${baseRgb}, 0.28)`);
					axisGrad.addColorStop(0.5, `rgba(${baseRgb}, 0.62)`);
					axisGrad.addColorStop(0.85, `rgba(${baseRgb}, 0.28)`);
					axisGrad.addColorStop(1, `rgba(${baseRgb}, 0.0)`);

					ctx.beginPath();
					ctx.moveTo(padX, cy);
					ctx.lineTo(padX + spanW, cy);
					ctx.strokeStyle = axisGrad;
					ctx.lineWidth = 1;
					ctx.stroke();

					// Only draw the multi-strand harmonic waves when there is audible energy
					if (maxAmp > 0.35) {
						const steps = 96;
						const phase = physics.orbitPhase * 2.2 + timeSec * 1.35;

						for (let sIdx = 0; sIdx < STRANDS.length; sIdx++) {
							const st = STRANDS[sIdx];
							const bandEnergy =
								st.bandWeight === 'low'
									? low
									: st.bandWeight === 'mid'
										? mid
										: st.bandWeight === 'high'
											? high
											: (low + mid + high) / 3;

							const strandAmp = maxAmp * st.ampScale * (1 + bandEnergy * 0.85);
							const alpha = Math.min(0.95, st.baseAlpha * (0.78 + rms * 0.45));

							const strokeGrad = ctx.createLinearGradient(padX, cy, padX + spanW, cy);
							const edgeRgb = amber > 0.35 ? '217, 166, 90' : isLight ? '14, 123, 140' : '75, 190, 208';
							const midRgb =
								amber > 0.35
									? '235, 195, 125'
									: isLight
										? sIdx === 0
											? '16, 25, 33'
											: '29, 106, 138'
										: sIdx === 0
											? '229, 235, 237'
											: '145, 217, 242';

							strokeGrad.addColorStop(0, `rgba(${edgeRgb}, 0.02)`);
							strokeGrad.addColorStop(0.18, `rgba(${edgeRgb}, ${alpha * 0.65})`);
							strokeGrad.addColorStop(0.5, `rgba(${midRgb}, ${alpha})`);
							strokeGrad.addColorStop(0.82, `rgba(${edgeRgb}, ${alpha * 0.65})`);
							strokeGrad.addColorStop(1, `rgba(${edgeRgb}, 0.02)`);

							ctx.beginPath();
							for (let i = 0; i <= steps; i++) {
								const u = i / steps;
								const x = padX + u * spanW;

								// Spindle envelope: tapers strictly to 0 at u=0 and u=1, swelling smoothly in center
								const sinEnv = Math.sin(Math.PI * u);
								const spindle = Math.pow(sinEnv, 2.2) * Math.exp(-2.4 * Math.pow(u - 0.5, 2));

								const w1 = Math.sin(u * Math.PI * 2 * st.freqA + phase * st.speedA + st.phaseOffset);
								const w2 = Math.cos(u * Math.PI * 2 * st.freqB + phase * st.speedB - st.phaseOffset * 0.7);
								const wave = (w1 * 0.65 + w2 * 0.35) * spindle * strandAmp;

								const y = cy + wave;
								if (i === 0) ctx.moveTo(x, y);
								else ctx.lineTo(x, y);
							}

							ctx.strokeStyle = strokeGrad;
							ctx.lineWidth = st.lineWidth;
							ctx.lineCap = 'round';
							ctx.lineJoin = 'round';
							ctx.stroke();
						}
					}

					ctx.restore();
				}
			}
			raf = requestAnimationFrame(renderWave);
		};

		raf = requestAnimationFrame(renderWave);
		return () => cancelAnimationFrame(raf);
	});
</script>

<div
	class={`relative flex w-full items-center justify-center select-none ${
		compact ? 'h-20 sm:h-24' : 'h-24 sm:h-28'
	}`}
>
	<canvas
		bind:this={canvasEl}
		class="h-full w-full max-w-md"
		aria-label="Sound-reactive harmonic waveform"
	></canvas>
</div>
