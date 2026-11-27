import type { OrganismPhysics } from './spring-physics';

interface Particle2D {
	angle: number;
	dist: number;
	phase: number;
	size: number;
}

// Canvas 2D fallback renderer for devices without WebGL support.
export class FallbackOrganism2D {
	private particles: Particle2D[];

	constructor() {
		this.particles = Array.from({ length: 48 }, (_, i) => ({
			angle: (i / 48) * Math.PI * 2,
			dist: 0.35 + ((i * 37) % 100) / 140,
			phase: i * 0.7,
			size: 1.2 + (i % 3) * 0.7
		}));
	}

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
		const baseR = Math.min(w, h) * 0.31 * physics.scale.value;
		const amber = physics.amberHighlight.value;
		const strokeCol = amber > 0.25 ? `rgba(217, 166, 90, ${0.55 + amber * 0.35})` : 'rgba(145, 217, 242, 0.72)';
		const fillCol = amber > 0.25 ? 'rgba(217, 166, 90, 0.10)' : 'rgba(75, 190, 208, 0.11)';

		for (let layer = 0; layer < 2; layer++) {
			const rScale = layer === 0 ? 1.0 : 0.72;
			ctx.beginPath();
			const steps = 48;
			for (let i = 0; i <= steps; i++) {
				const a = (i / steps) * Math.PI * 2;
				const asym = 1 + 0.14 * Math.sin(a * 2 + timeSec * 0.4 + layer) + 0.08 * Math.cos(a * 3 - timeSec * 0.6);
				const audioDisp = 1 + physics.turbulence.value * 0.08 * Math.sin(a * 5 + timeSec * 4) + physics.low.value * 0.07;
				const r = baseR * rScale * asym * audioDisp;
				const x = cx + Math.cos(a) * r * 1.12;
				const y = cy + Math.sin(a) * r * 0.92;
				if (i === 0) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			ctx.closePath();
			ctx.fillStyle = fillCol;
			ctx.fill();
			ctx.lineWidth = layer === 0 ? 1.5 : 1.0;
			ctx.strokeStyle = strokeCol;
			ctx.stroke();
		}

		const branches = 18;
		for (let b = 0; b < branches; b++) {
			const a = (b / branches) * Math.PI * 2 + Math.sin(timeSec * 0.2 + b) * 0.08;
			const len = baseR * (0.58 + (b % 3) * 0.11);
			const endX = cx + Math.cos(a) * len * 1.1;
			const endY = cy + Math.sin(a) * len * 0.9;
			const ctrlX = cx + Math.cos(a + 0.3) * len * 0.5;
			const ctrlY = cy + Math.sin(a + 0.3) * len * 0.5;

			ctx.beginPath();
			ctx.moveTo(cx + 6, cy - 3);
			ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
			ctx.strokeStyle = `rgba(75, 190, 208, ${0.18 + physics.filamentEnergy.value * 0.35})`;
			ctx.lineWidth = 1;
			ctx.stroke();
		}

		for (const p of this.particles) {
			const a = p.angle + timeSec * 0.15;
			const r = baseR * p.dist;
			const x = cx + Math.cos(a) * r * 1.15;
			const y = cy + Math.sin(a) * r * 0.92;
			ctx.beginPath();
			ctx.arc(x, y, p.size, 0, Math.PI * 2);
			ctx.fillStyle = `rgba(145, 217, 242, ${0.25 + 0.35 * Math.sin(timeSec * 1.5 + p.phase)})`;
			ctx.fill();
		}
	}
}
