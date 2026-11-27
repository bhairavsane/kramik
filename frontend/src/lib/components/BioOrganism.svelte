<script lang="ts">
	import { onMount } from 'svelte';
	import * as THREE from 'three';
	import type { AudioMetrics } from '$lib/audio/audio-telemetry';
	import type { OrganismState, ThemeMode } from '$lib/stores/session.svelte';
	import { buildFilamentGeometry, buildParticleGeometry } from '$lib/organism/morphology';
	import {
		filamentFragmentShader,
		filamentVertexShader,
		membraneFragmentShader,
		membraneVertexShader,
		particleFragmentShader,
		particleVertexShader
	} from '$lib/organism/shaders';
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
		let group: THREE.Group | null = null;
		let outerMat: THREE.ShaderMaterial | null = null;
		let innerMat: THREE.ShaderMaterial | null = null;
		let filMat: THREE.ShaderMaterial | null = null;
		let partMat: THREE.ShaderMaterial | null = null;
		let resizeObs: ResizeObserver | null = null;
		const disposables: { dispose(): void }[] = [];

		try {
			renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
			renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
			renderer.setSize(containerEl.clientWidth || 320, containerEl.clientHeight || 320);
			containerEl.appendChild(renderer.domElement);

			scene = new THREE.Scene();
			camera = new THREE.PerspectiveCamera(42, (containerEl.clientWidth || 1) / (containerEl.clientHeight || 1), 0.1, 20);
			camera.position.z = 3.35;

			group = new THREE.Group();
			scene.add(group);

			const memGeo = new THREE.IcosahedronGeometry(1.0, 5);
			outerMat = new THREE.ShaderMaterial({
				vertexShader: membraneVertexShader,
				fragmentShader: membraneFragmentShader,
				transparent: true,
				depthWrite: false,
				side: THREE.DoubleSide,
				uniforms: {
					uTime: { value: 0 }, uLayer: { value: 0 }, uScale: { value: 1 },
					uTurbulence: { value: 0.18 }, uOutwardWave: { value: 0 },
					uLow: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 },
					uAmber: { value: 0 }, uFilamentEnergy: { value: 0.22 }, uIsLight: { value: 0 }
				}
			});
			innerMat = outerMat.clone();
			innerMat.uniforms.uLayer.value = 1.0;

			const outerMesh = new THREE.Mesh(memGeo, outerMat);
			const innerMesh = new THREE.Mesh(memGeo, innerMat);
			innerMesh.scale.setScalar(0.71);
			group.add(outerMesh, innerMesh);

			const filGeo = buildFilamentGeometry(42, 12);
			filMat = new THREE.ShaderMaterial({
				vertexShader: filamentVertexShader,
				fragmentShader: filamentFragmentShader,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				uniforms: {
					uTime: { value: 0 }, uScale: { value: 1 }, uHigh: { value: 0 },
					uPulseSpeed: { value: 0.45 }, uFilamentEnergy: { value: 0.22 }, uAmber: { value: 0 }
				}
			});
			group.add(new THREE.LineSegments(filGeo, filMat));

			const partGeo = buildParticleGeometry(160);
			partMat = new THREE.ShaderMaterial({
				vertexShader: particleVertexShader,
				fragmentShader: particleFragmentShader,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uTurbulence: { value: 0.18 }, uAmber: { value: 0 } }
			});
			group.add(new THREE.Points(partGeo, partMat));

			disposables.push(memGeo, outerMat, innerMat, filGeo, filMat, partGeo, partMat);

			resizeObs = new ResizeObserver(() => {
				if (!containerEl || !renderer || !camera) return;
				const w = containerEl.clientWidth;
				const h = containerEl.clientHeight;
				if (w > 0 && h > 0) {
					renderer.setSize(w, h);
					camera.aspect = w / h;
					camera.updateProjectionMatrix();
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

			if (!webglUnsupported && renderer && scene && camera && group && outerMat && innerMat && filMat && partMat) {
				const lightVal = theme === 'light' ? 1.0 : 0.0;
				for (const m of [outerMat, innerMat]) {
					m.uniforms.uTime.value = timeSec;
					m.uniforms.uScale.value = physics.scale.value;
					m.uniforms.uTurbulence.value = physics.turbulence.value;
					m.uniforms.uOutwardWave.value = physics.outwardWave.value;
					m.uniforms.uLow.value = physics.low.value;
					m.uniforms.uMid.value = physics.mid.value;
					m.uniforms.uHigh.value = physics.high.value;
					m.uniforms.uAmber.value = physics.amberHighlight.value;
					m.uniforms.uFilamentEnergy.value = physics.filamentEnergy.value;
					m.uniforms.uIsLight.value = lightVal;
				}
				filMat.uniforms.uTime.value = timeSec;
				filMat.uniforms.uScale.value = physics.scale.value;
				filMat.uniforms.uHigh.value = physics.high.value;
				filMat.uniforms.uPulseSpeed.value = physics.pulseSpeed.value;
				filMat.uniforms.uFilamentEnergy.value = physics.filamentEnergy.value;
				filMat.uniforms.uAmber.value = physics.amberHighlight.value;

				partMat.uniforms.uTime.value = timeSec;
				partMat.uniforms.uScale.value = physics.scale.value;
				partMat.uniforms.uTurbulence.value = physics.turbulence.value;
				partMat.uniforms.uAmber.value = physics.amberHighlight.value;

				group.rotation.y = timeSec * 0.14;
				group.rotation.x = Math.sin(timeSec * 0.22) * 0.16;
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

<div class={`relative flex w-full items-center justify-center ${compact ? 'h-32' : 'h-[42dvh] min-h-[260px] max-h-[420px]'}`}>
	{#if webglUnsupported}
		<canvas bind:this={fallbackCanvas} class="h-full w-full" aria-label="Field organism visual"></canvas>
	{:else}
		<div bind:this={containerEl} class="h-full w-full" aria-label="Field organism visual"></div>
	{/if}
</div>
