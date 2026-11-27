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
	swayAmp = new SpringValue(0.35);
	membraneRipple = new SpringValue(0.15);
	membraneExpand = new SpringValue(0.0);
	filamentGlow = new SpringValue(0.38);
	pulseSpeed = new SpringValue(0.28);
	emergeLevel = new SpringValue(0.68);
	waveFront = new SpringValue(0.0);
	amberHighlight = new SpringValue(0.0);
	contraction = new SpringValue(0.0);
	rms = new SpringValue(0.0);
	low = new SpringValue(0.0);
	mid = new SpringValue(0.0);
	high = new SpringValue(0.0);

	private prevState: OrganismState = 'dormant';

	update(dt: number, state: OrganismState, metrics: AudioMetrics, hasLiveTTS: boolean, timeSec: number): void {
		if (state === 'interrupted' && this.prevState !== 'interrupted') {
			this.contraction.velocity += 3.2;
			this.amberHighlight.value = 1.0;
		}
		if (state === 'responding' && this.prevState !== 'responding') {
			this.waveFront.value = -0.2;
		}
		this.prevState = state;

		this.rms.target = metrics.rms;
		this.low.target = metrics.low;
		this.mid.target = metrics.mid;
		this.high.target = metrics.high;

		const r = this.rms.step(dt, 46, 8.5);
		this.low.step(dt, 38, 7.5);
		this.mid.step(dt, 46, 8.0);
		this.high.step(dt, 58, 9.0);

		switch (state) {
			case 'dormant':
				this.swayAmp.target = 0.38;
				this.membraneRipple.target = 0.16;
				this.membraneExpand.target = 0.0;
				this.filamentGlow.target = 0.36;
				this.pulseSpeed.target = 0.24;
				this.emergeLevel.target = 0.72 + 0.06 * Math.sin(timeSec * 0.35);
				this.waveFront.target = 0.0;
				this.amberHighlight.target = 0.0;
				this.contraction.target = 0.0;
				break;
			case 'listening':
				this.swayAmp.target = 0.55 + r * 0.75;
				this.membraneRipple.target = 0.42 + r * 0.95;
				this.membraneExpand.target = r * 0.18;
				this.filamentGlow.target = 0.58 + this.high.value * 0.55;
				this.pulseSpeed.target = 0.55 + r * 1.1;
				this.emergeLevel.target = 0.88;
				this.waveFront.target = 0.25 + r * 0.5;
				this.amberHighlight.target = 0.0;
				this.contraction.target = 0.0;
				break;
			case 'thinking':
				this.swayAmp.target = 0.24;
				this.membraneRipple.target = 0.14;
				this.membraneExpand.target = -0.06;
				this.filamentGlow.target = 0.96;
				this.pulseSpeed.target = 1.25;
				this.emergeLevel.target = 1.0;
				this.waveFront.target = 0.45;
				this.amberHighlight.target = 0.0;
				this.contraction.target = 0.0;
				break;
			case 'responding': {
				const ttsDrive = hasLiveTTS ? r * 0.65 : 0.25 + 0.12 * Math.sin(timeSec * 2.8);
				this.swayAmp.target = 0.48 + ttsDrive * 0.5;
				this.membraneRipple.target = 0.48 + ttsDrive * 0.8;
				this.membraneExpand.target = 0.22 + ttsDrive * 0.35;
				this.filamentGlow.target = 0.88 + ttsDrive * 0.35;
				this.pulseSpeed.target = 1.05;
				this.emergeLevel.target = 0.96;
				this.waveFront.target = 1.0 + ttsDrive * 0.4;
				this.amberHighlight.target = 0.0;
				this.contraction.target = 0.0;
				break;
			}
			case 'interrupted':
				this.swayAmp.target = 0.62;
				this.membraneRipple.target = 0.52;
				this.membraneExpand.target = -0.18;
				this.filamentGlow.target = 0.65;
				this.pulseSpeed.target = 1.6;
				this.emergeLevel.target = 0.82;
				this.waveFront.target = 0.1;
				this.amberHighlight.target = 0.9;
				this.contraction.target = 0.35;
				break;
		}

		this.swayAmp.step(dt, 20, 5.5);
		this.membraneRipple.step(dt, 26, 6.0);
		this.membraneExpand.step(dt, 24, 6.2);
		this.filamentGlow.step(dt, 26, 6.5);
		this.pulseSpeed.step(dt, 18, 5.2);
		this.emergeLevel.step(dt, 14, 5.0);
		this.waveFront.step(dt, 16, 4.8);
		this.amberHighlight.step(dt, 36, 7.2);
		this.contraction.step(dt, 75, 9.5);
	}
}
