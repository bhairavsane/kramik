<script lang="ts">
	import { onMount } from 'svelte';
	import * as THREE from 'three';
	import type { AudioMetrics } from '$lib/audio/audio-telemetry';
	import type { OrganismState, ThemeMode } from '$lib/stores/session.svelte';
	import { generateFluidNetwork } from '$lib/organism/network-graph';
	import { buildMembraneSheetsGeometry } from '$lib/organism/membrane-sheets';
	import {
		sheetFragmentShader,
		sheetVertexShader,
		tubeFragmentShader,
		tubeVertexShader
	} from '$lib/organism/shaders';
	import {
		filamentFragmentShader,
		filamentVertexShader,
		particleFragmentShader,
		particleVertexShader
	} from '$lib/organism/filament-shaders';
	import { OrganismPhysics } from '$lib/organism/spring-physics';
	import { FallbackOrganism2D } from '$lib/organism/fallback-2d';

	interface Props {
		state: OrganismState;
		getAudioMetrics: () => AudioMetrics;
		hasLiveTTS: () => boolean;
		theme: ThemeMode;
		compact?: boolean;
	}
	let { state: orgState, getAudioMetrics, hasLiveTTS, theme, compact = false }: Props = $props();

	let containerEl: HTMLDivElement | undefined = $state();
	let webglUnsupported = $state(false);
	let fallbackCanvas: HTMLCanvasElement | undefined = $state();

	onMount(() => {
		if (!containerEl) return;
		const physics = new OrganismPhysics();
		let raf = 0;
		let prevMs = performance.now();

		let renderer: THREE.WebGLRenderer | null = null;
		let scene: THREE.Scene | null = null;
		let camera: THREE.PerspectiveCamera | null = null;
		let sheetMat: THREE.ShaderMaterial | null = null;
		let tubeMat: THREE.ShaderMaterial | null = null;
		let filMat: THREE.ShaderMaterial | null = null;
		let partMat: THREE.ShaderMaterial | null = null;
		let resizeObs: ResizeObserver | null = null;
		const disposables: { dispose(): void }[] = [];

		const fitCamera = (w: number, h: number) => {
			if (!camera) return;
			const aspect = Math.max(0.5, w / Math.max(1, h));
			camera.aspect = aspect;
			camera.position.z = aspect < 1.0 ? 3.35 / Math.max(0.78, aspect) : 3.1;
			camera.updateProjectionMatrix();
		};

		try {
			renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
			renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
			const initW = containerEl.clientWidth || 358;
			const initH = containerEl.clientHeight || 340;
			renderer.setSize(initW, initH);
			containerEl.appendChild(renderer.domElement);

			scene = new THREE.Scene();
			camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 20);
			fitCamera(initW, initH);

			const net = generateFluidNetwork();
			const sheetGeo = buildMembraneSheetsGeometry(net.branches);

			const sharedMotion = {
				uTime: { value: 0 }, uOrbit: { value: 0 },
				uSway: { value: 0.28 }, uRipple: { value: 0.14 },
				uExpand: { value: 0 }, uContraction: { value: 0 },
				uLow: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 },
				uOnset: { value: 0 }, uCentroid: { value: 0.35 }
			};

			sheetMat = new THREE.ShaderMaterial({
				vertexShader: sheetVertexShader,
				fragmentShader: sheetFragmentShader,
				transparent: true,
				depthWrite: false,
				side: THREE.DoubleSide,
				uniforms: { ...sharedMotion, uWaveFront: { value: 0 }, uAmber: { value: 0 }, uIsLight: { value: 0 } }
			});

			tubeMat = new THREE.ShaderMaterial({
				vertexShader: tubeVertexShader,
				fragmentShader: tubeFragmentShader,
				transparent: true,
				depthWrite: false,
				uniforms: {
					...sharedMotion, uPulseSpeed: { value: 0.32 },
					uFilamentGlow: { value: 0.42 }, uEmerge: { value: 0.78 }, uAmber: { value: 0 }
				}
			});

			filMat = new THREE.ShaderMaterial({
				vertexShader: filamentVertexShader,
				fragmentShader: filamentFragmentShader,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				uniforms: {
					...sharedMotion, uPulseSpeed: { value: 0.32 },
					uFilamentGlow: { value: 0.42 }, uEmerge: { value: 0.78 },
					uAmber: { value: 0 }, uNoiseFloor: { value: 0.08 }
				}
			});

			partMat = new THREE.ShaderMaterial({
				vertexShader: particleVertexShader,
				fragmentShader: particleFragmentShader,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				uniforms: {
					uTime: { value: 0 }, uOrbit: { value: 0 },
					uRipple: { value: 0.14 }, uOnset: { value: 0 }, uAmber: { value: 0 }
				}
			});

			scene.add(
				new THREE.Mesh(sheetGeo, sheetMat),
				new THREE.Mesh(net.tubeGeometry, tubeMat),
				new THREE.LineSegments(net.filamentGeometry, filMat),
				new THREE.Points(net.particleGeometry, partMat)
			);

			disposables.push(sheetGeo, net.tubeGeometry, net.filamentGeometry, net.particleGeometry, sheetMat, tubeMat, filMat, partMat);

			resizeObs = new ResizeObserver(() => {
				if (!containerEl || !renderer) return;
				const w = containerEl.clientWidth;
				const h = containerEl.clientHeight;
				if (w > 0 && h > 0) {
					renderer.setSize(w, h);
					fitCamera(w, h);
				}
			});
			resizeObs.observe(containerEl);
		} catch {
			webglUnsupported = true;
		}

		const fallback = new FallbackOrganism2D();
		const animate = (nowMs: number) => {
			const dt = (nowMs - prevMs) / 1000;
			prevMs = nowMs;
			const timeSec = nowMs / 1000;
			physics.update(dt, orgState, getAudioMetrics(), hasLiveTTS(), timeSec);

			if (!webglUnsupported && renderer && scene && camera && sheetMat && tubeMat && filMat && partMat) {
				const lightVal = theme === 'light' ? 1.0 : 0.0;
				for (const m of [sheetMat, tubeMat, filMat]) {
					m.uniforms.uTime.value = timeSec;
					m.uniforms.uOrbit.value = physics.orbitPhase;
					m.uniforms.uSway.value = physics.swayAmp.value;
					m.uniforms.uRipple.value = physics.membraneRipple.value;
					m.uniforms.uExpand.value = physics.membraneExpand.value;
					m.uniforms.uContraction.value = physics.contraction.value;
					m.uniforms.uLow.value = physics.low.value;
					m.uniforms.uMid.value = physics.mid.value;
					m.uniforms.uHigh.value = physics.high.value;
					m.uniforms.uOnset.value = physics.onset.value;
					m.uniforms.uCentroid.value = physics.centroid.value;
					m.uniforms.uAmber.value = physics.amberHighlight.value;
				}
				sheetMat.uniforms.uWaveFront.value = physics.waveFront.value;
				sheetMat.uniforms.uIsLight.value = lightVal;
				filMat.uniforms.uNoiseFloor.value = physics.noiseFloor.value;

				for (const m of [tubeMat, filMat]) {
					m.uniforms.uPulseSpeed.value = physics.pulseSpeed.value;
					m.uniforms.uFilamentGlow.value = physics.filamentGlow.value;
					m.uniforms.uEmerge.value = physics.emergeLevel.value;
				}

				partMat.uniforms.uTime.value = timeSec;
				partMat.uniforms.uOrbit.value = physics.orbitPhase;
				partMat.uniforms.uRipple.value = physics.membraneRipple.value;
				partMat.uniforms.uOnset.value = physics.onset.value;
				partMat.uniforms.uAmber.value = physics.amberHighlight.value;

				camera.position.x = Math.sin(timeSec * 0.22) * 0.11;
				camera.position.y = Math.cos(timeSec * 0.18) * 0.09;
				camera.lookAt(0, 0, 0);
				renderer.render(scene, camera);
			} else if (fallbackCanvas) {
				fallback.render(fallbackCanvas, physics, timeSec);
			}
			raf = requestAnimationFrame(animate);
		};
		raf = requestAnimationFrame(animate);

		return () => {
			cancelAnimationFrame(raf);
			resizeObs?.disconnect();
			for (const d of disposables) d.dispose();
			renderer?.dispose();
			if (renderer?.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
		};
	});
</script>

<div class={`relative flex w-full items-center justify-center ${compact ? 'h-32' : 'h-[45dvh] min-h-[280px] max-h-[440px]'}`}>
	{#if webglUnsupported}
		<canvas bind:this={fallbackCanvas} class="h-full w-full" aria-label="Field organism visual"></canvas>
	{:else}
		<div bind:this={containerEl} class="h-full w-full" aria-label="Field organism visual"></div>
	{/if}
</div>
