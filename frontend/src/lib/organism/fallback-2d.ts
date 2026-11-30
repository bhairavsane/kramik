import type { OrganismPhysics } from './spring-physics';

// 2D Canvas fallback rendering the coaxial "Cymatic Ferro-Lens" & outer factory noise-shield reticle.
export class FallbackOrganism2D {
	render(canvas: HTMLCanvasElement, physics: OrganismPhysics, timeSec: number): void {
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const dpr = Math.min(2, window.devicePixelRatio || 1);
		const w = canvas.clientWidth;
		const h = canvas.clientHeight;
		if (w === 0 || h === 0) return;

		if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
			canvas.width = Math.floor(w * dpr);
			canvas.height = Math.floor(h * dpr);
		}
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, w, h);

		const cx = w / 2;
		const cy = h / 2;
		const baseR = Math.min(w, h) * 0.36;
		const amber = physics.amberHighlight.value;
		const tealRGB = amber > 0.3 ? '255, 176, 32' : '0, 229, 195';
		const cobaltRGB = amber > 0.3 ? '217, 166, 90' : '59, 130, 246';

		this.drawNoiseShieldReticle(ctx, cx, cy, baseR * 1.15, physics, cobaltRGB, tealRGB);
		this.drawCymaticHarmonicRings(ctx, cx, cy, baseR, physics, timeSec, tealRGB, cobaltRGB);
	}

	private drawNoiseShieldReticle(
		ctx: CanvasRenderingContext2D,
		cx: number,
		cy: number,
		radius: number,
		physics: OrganismPhysics,
		cobaltRGB: string,
		tealRGB: string
	): void {
		const ticks = 48;
		const activeRatio = 0.18 + physics.noiseFloor.value * 0.75;
		for (let i = 0; i < ticks; i++) {
			const a = (i / ticks) * Math.PI * 2;
			const isMajor = i % 4 === 0;
			const rIn = isMajor ? radius - 8 : radius - 4;
			const active = i / ticks <= activeRatio;
			ctx.beginPath();
			ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
			ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
			ctx.strokeStyle = `rgba(${active ? tealRGB : cobaltRGB}, ${active ? 0.55 : 0.22})`;
			ctx.lineWidth = isMajor ? 1.5 : 1.0;
			ctx.stroke();
		}
	}

	private drawCymaticHarmonicRings(
		ctx: CanvasRenderingContext2D,
		cx: number,
		cy: number,
		baseR: number,
		physics: OrganismPhysics,
		timeSec: number,
		tealRGB: string,
		cobaltRGB: string
	): void {
		const modes = [2, 3, 4, 5, 7];
		const f1 = physics.low.value;
		const f2 = physics.mid.value;
		const f3 = physics.high.value;

		for (let mIdx = 0; mIdx < modes.length; mIdx++) {
			const mode = modes[mIdx];
			const ringR = baseR * (0.34 + mIdx * 0.15) * (1 + f1 * 0.12 + physics.membraneExpand.value * 0.15);
			const dir = mIdx % 2 === 0 ? 1 : -0.8;
			const phase = physics.orbitPhase * dir + mIdx * 0.9;
			const steps = 96;

			ctx.beginPath();
			for (let s = 0; s <= steps; s++) {
				const theta = (s / steps) * Math.PI * 2;
				const wave = Math.cos(mode * theta + phase) * baseR * (0.025 + f2 * 0.11);
				const crisp = Math.sin((mode * 2 + 1) * theta - timeSec * 10) * baseR * (f3 * 0.035);
				const r = ringR + wave + crisp;
				const x = cx + Math.cos(theta) * r;
				const y = cy + Math.sin(theta) * r;
				if (s === 0) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			ctx.closePath();
			ctx.fillStyle = `rgba(${cobaltRGB}, ${0.04 + physics.rms.value * 0.06})`;
			ctx.fill();
			ctx.strokeStyle = `rgba(${tealRGB}, ${0.35 + physics.filamentGlow.value * 0.42})`;
			ctx.lineWidth = mIdx < 2 ? 1.8 : 1.15;
			ctx.stroke();
		}
	}
}
