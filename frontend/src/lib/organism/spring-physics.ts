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
	scale = new SpringValue(1.0);
	turbulence = new SpringValue(0.18);
	filamentEnergy = new SpringValue(0.22);
	pulseSpeed = new SpringValue(0.45);
	outwardWave = new SpringValue(0.0);
	amberHighlight = new SpringValue(0.0);
	rms = new SpringValue(0.0);
	low = new SpringValue(0.0);
	mid = new SpringValue(0.0);
	high = new SpringValue(0.0);

	private prevState: OrganismState = 'dormant';

	update(dt: number, state: OrganismState, metrics: AudioMetrics, hasLiveTTS: boolean, timeSec: number): void {
		if (state === 'interrupted' && this.prevState !== 'interrupted') {
			// Rapid physical recoil on barge-in
			this.scale.velocity -= 2.4;
			this.amberHighlight.value = 1.0;
		}
		this.prevState = state;

		this.rms.target = metrics.rms;
		this.low.target = metrics.low;
		this.mid.target = metrics.mid;
		this.high.target = metrics.high;

		const r = this.rms.step(dt, 48, 9);
		this.low.step(dt, 42, 8);
		this.mid.step(dt, 46, 8);
		this.high.step(dt, 54, 9);

		switch (state) {
			case 'dormant':
				this.scale.target = 0.96 + 0.025 * Math.sin(timeSec * 0.9);
				this.turbulence.target = 0.16;
				this.filamentEnergy.target = 0.22;
				this.pulseSpeed.target = 0.35;
				this.outwardWave.target = 0.0;
				this.amberHighlight.target = 0.0;
				break;
			case 'listening':
				this.scale.target = 1.02 + r * 0.16;
				this.turbulence.target = 0.34 + r * 0.72;
				this.filamentEnergy.target = 0.45 + this.high.value * 0.55;
				this.pulseSpeed.target = 0.8 + r * 1.4;
				this.outwardWave.target = 0.15 + r * 0.35;
				this.amberHighlight.target = 0.0;
				break;
			case 'thinking':
				this.scale.target = 0.99;
				this.turbulence.target = 0.14;
				this.filamentEnergy.target = 0.95;
				this.pulseSpeed.target = 1.9;
				this.outwardWave.target = 0.25;
				this.amberHighlight.target = 0.0;
				break;
			case 'responding': {
				const waveDrive = hasLiveTTS ? r * 0.28 : 0.08 + 0.05 * Math.sin(timeSec * 3.2);
				this.scale.target = 1.06 + waveDrive;
				this.turbulence.target = hasLiveTTS ? 0.36 + r * 0.55 : 0.28;
				this.filamentEnergy.target = 0.85 + (hasLiveTTS ? r * 0.4 : 0.15);
				this.pulseSpeed.target = 1.45;
				this.outwardWave.target = hasLiveTTS ? 0.75 + r * 0.45 : 0.7;
				this.amberHighlight.target = 0.0;
				break;
			}
			case 'interrupted':
				this.scale.target = 0.82;
				this.turbulence.target = 0.55;
				this.filamentEnergy.target = 0.5;
				this.pulseSpeed.target = 2.4;
				this.outwardWave.target = 0.05;
				this.amberHighlight.target = 0.85;
				break;
		}

		const stiff = state === 'interrupted' ? 90 : 28;
		const damp = state === 'interrupted' ? 10 : 6.2;
		this.scale.step(dt, stiff, damp);
		this.turbulence.step(dt, 24, 6);
		this.filamentEnergy.step(dt, 26, 6.5);
		this.pulseSpeed.step(dt, 18, 5.5);
		this.outwardWave.step(dt, 22, 6);
		this.amberHighlight.step(dt, 35, 7);
	}
}
