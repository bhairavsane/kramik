import type { AudioMetrics } from '$lib/audio/audio-telemetry';
import type { OrganismState } from '$lib/stores/session.svelte';

export class SpringValue {
	value: number;
	velocity = 0;
	target: number;

	constructor(initial: number) {
		this.value = initial;
		this.target = initial;
	}

	step(dt: number, stiffness: number, damping: number): number {
		const clampedDt = Math.min(0.04, Math.max(0.001, dt));
		const force = (this.target - this.value) * stiffness;
		this.velocity = (this.velocity + force * clampedDt) * Math.exp(-damping * clampedDt);
		this.value += this.velocity * clampedDt;
		return this.value;
	}
}

export class OrganismPhysics {
	swayAmp = new SpringValue(0.28);
	membraneRipple = new SpringValue(0.14);
	membraneExpand = new SpringValue(0.0);
	filamentGlow = new SpringValue(0.42);
	pulseSpeed = new SpringValue(0.32);
	emergeLevel = new SpringValue(0.78);
	waveFront = new SpringValue(0.0);
	amberHighlight = new SpringValue(0.0);
	contraction = new SpringValue(0.0);
	rms = new SpringValue(0.0);
	low = new SpringValue(0.0);
	mid = new SpringValue(0.0);
	high = new SpringValue(0.0);
	onset = new SpringValue(0.0);
	centroid = new SpringValue(0.35);
	noiseFloor = new SpringValue(0.08);
	orbitPhase = 0;
	shockwavePhase = 1.5;

	private prevState: OrganismState = 'dormant';

	update(dt: number, state: OrganismState, metrics: AudioMetrics, hasLiveTTS: boolean, timeSec: number): void {
		this.handleStateTransitions(state, metrics.onset);
		this.stepAudioSprings(dt, metrics);
		this.applyStateTargets(state, hasLiveTTS, timeSec);
		this.stepMotionSprings(dt);
		this.orbitPhase += dt * (0.22 + this.pulseSpeed.value * 0.55 + this.rms.value * 0.85);
		this.shockwavePhase = Math.min(2.5, this.shockwavePhase + dt * (2.4 + this.rms.value * 1.8));
	}

	private handleStateTransitions(state: OrganismState, onsetVal: number): void {
		if (state === 'interrupted' && this.prevState !== 'interrupted') {
			this.contraction.velocity += 4.2;
			this.amberHighlight.value = 1.0;
			this.shockwavePhase = 0.0;
		}
		if (state === 'responding' && this.prevState !== 'responding') {
			this.waveFront.value = -0.25;
			this.shockwavePhase = 0.0;
		}
		if (onsetVal > 0.38 && this.shockwavePhase > 0.28) {
			this.shockwavePhase = 0.0;
			this.membraneExpand.velocity += onsetVal * 1.65;
		}
		this.prevState = state;
	}

	private stepAudioSprings(dt: number, metrics: AudioMetrics): void {
		this.rms.target = metrics.rms;
		this.low.target = metrics.low;
		this.mid.target = metrics.mid;
		this.high.target = metrics.high;
		this.onset.target = metrics.onset;
		this.centroid.target = metrics.centroid;
		this.noiseFloor.target = metrics.noiseFloor;

		// High-stiffness underdamped springs preserve 6ms syllabic transients and formant articulation.
		this.rms.step(dt, 95, 10.5);
		this.low.step(dt, 72, 9.0);
		this.mid.step(dt, 92, 10.0);
		this.high.step(dt, 115, 11.5);
		this.onset.step(dt, 140, 12.0);
		this.centroid.step(dt, 48, 8.0);
		this.noiseFloor.step(dt, 24, 6.5);
	}

	private applyStateTargets(state: OrganismState, hasLiveTTS: boolean, timeSec: number): void {
		const r = this.rms.value;
		const o = this.onset.value;
		switch (state) {
			case 'dormant':
				this.swayAmp.target = 0.24;
				this.membraneRipple.target = 0.12;
				this.membraneExpand.target = 0.02 * Math.sin(timeSec * 1.25);
				this.filamentGlow.target = 0.38;
				this.pulseSpeed.target = 0.22;
				this.emergeLevel.target = 0.78;
				this.waveFront.target = 0.0;
				this.amberHighlight.target = 0.0;
				this.contraction.target = 0.0;
				break;
			case 'listening':
				this.swayAmp.target = 0.42 + r * 0.95;
				this.membraneRipple.target = 0.34 + r * 1.35 + o * 0.55;
				this.membraneExpand.target = 0.08 + r * 0.38 + o * 0.22;
				this.filamentGlow.target = 0.62 + r * 0.65 + this.high.value * 0.45;
				this.pulseSpeed.target = 0.58 + r * 1.35;
				this.emergeLevel.target = 0.94;
				this.waveFront.target = this.shockwavePhase;
				this.amberHighlight.target = 0.0;
				this.contraction.target = 0.0;
				break;
			case 'thinking':
				this.swayAmp.target = 0.32;
				this.membraneRipple.target = 0.48 + 0.18 * Math.sin(timeSec * 6.5);
				this.membraneExpand.target = -0.14;
				this.filamentGlow.target = 1.08;
				this.pulseSpeed.target = 1.85;
				this.emergeLevel.target = 1.0;
				this.waveFront.target = (timeSec * 1.6) % 1.4;
				this.amberHighlight.target = 0.12;
				this.contraction.target = 0.18;
				break;
			case 'responding': {
				const drive = hasLiveTTS ? r * 1.15 + o * 0.45 : 0.32 + 0.18 * Math.sin(timeSec * 3.8);
				this.swayAmp.target = 0.52 + drive * 0.75;
				this.membraneRipple.target = 0.52 + drive * 1.25;
				this.membraneExpand.target = 0.18 + drive * 0.48;
				this.filamentGlow.target = 0.92 + drive * 0.45;
				this.pulseSpeed.target = 1.15 + drive * 0.9;
				this.emergeLevel.target = 1.0;
				this.waveFront.target = this.shockwavePhase;
				this.amberHighlight.target = 0.0;
				this.contraction.target = 0.0;
				break;
			}
			case 'interrupted':
				this.swayAmp.target = 0.68;
				this.membraneRipple.target = 0.72;
				this.membraneExpand.target = -0.22;
				this.filamentGlow.target = 0.95;
				this.pulseSpeed.target = 2.1;
				this.emergeLevel.target = 0.92;
				this.waveFront.target = this.shockwavePhase;
				this.amberHighlight.target = 0.96;
				this.contraction.target = 0.52;
				break;
		}
	}

	private stepMotionSprings(dt: number): void {
		this.swayAmp.step(dt, 32, 6.5);
		this.membraneRipple.step(dt, 44, 7.2);
		this.membraneExpand.step(dt, 52, 7.8);
		this.filamentGlow.step(dt, 38, 7.0);
		this.pulseSpeed.step(dt, 28, 6.0);
		this.emergeLevel.step(dt, 22, 5.8);
		this.waveFront.step(dt, 34, 6.2);
		this.amberHighlight.step(dt, 48, 7.8);
		this.contraction.step(dt, 92, 9.5);
	}
}
