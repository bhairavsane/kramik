import type { OrganismPhysics } from './spring-physics';

interface Branch2D {
	x0: number;
	y0: number;
	cx: number;
	cy: number;
	x1: number;
	y1: number;
	phase: number;
	hasRibbon: boolean;
}

// Open asymmetric 1.5:1 mycelium & fluid ribbon Canvas 2D fallback (zero spheres/circles).
export class FallbackOrganism2D {
	private branches: Branch2D[];

	constructor() {
		const pts: [number, number, number, number, number, number, boolean][] = [
			[-0.44, -0.05, -0.22, -0.22, -0.06, 0.14, true],
			[-0.06, 0.14, 0.14, 0.22, 0.34, -0.04, true],
			[0.34, -0.04, 0.42, 0.12, 0.47, 0.06, true],
			[-0.36, 0.16, -0.16, 0.02, 0.11, -0.16, true],
			[0.11, -0.16, 0.28, -0.22, 0.42, -0.18, true],
			[-0.28, -0.14, -0.34, -0.28, -0.19, -0.32, false],
			[0.02, 0.18, -0.08, 0.34, 0.14, 0.32, false],
			[0.24, 0.04, 0.36, 0.26, 0.19, 0.29, false],
			[-0.40, 0.04, -0.28, 0.26, -0.12, 0.22, false]
		];
		this.branches = pts.map(([x0, y0, cx, cy, x1, y1, hasRibbon], i) => ({
			x0, y0, cx, cy, x1, y1, phase: i * 1.17, hasRibbon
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
		const spanX = w * 0.9;
		const spanY = h * 0.85;
		const sway = physics.swayAmp.value * 10;
		const amber = physics.amberHighlight.value;
		const colBase = amber > 0.25 ? '217, 166, 90' : '145, 217, 242';
		const colCyan = amber > 0.25 ? '217, 166, 90' : '75, 190, 208';

		for (const br of this.branches) {
			const dx = Math.sin(timeSec * 0.6 + br.phase) * sway;
			const dy = Math.cos(timeSec * 0.5 + br.phase) * sway;
			const x0 = cx + br.x0 * spanX + dx * 0.4;
			const y0 = cy + br.y0 * spanY + dy * 0.4;
			const mx = cx + br.cx * spanX + dx;
			const my = cy + br.cy * spanY + dy;
			const x1 = cx + br.x1 * spanX + dx * 0.6;
			const y1 = cy + br.y1 * spanY + dy * 0.6;

			if (br.hasRibbon) {
				ctx.beginPath();
				ctx.moveTo(x0, y0);
				ctx.quadraticCurveTo(mx, my - 16, x1, y1);
				ctx.quadraticCurveTo(mx, my + 16, x0, y0);
				ctx.fillStyle = `rgba(${colCyan}, ${0.09 + physics.membraneRipple.value * 0.08})`;
				ctx.fill();
			}

			ctx.beginPath();
			ctx.moveTo(x0, y0);
			ctx.quadraticCurveTo(mx, my, x1, y1);
			ctx.strokeStyle = `rgba(${colBase}, ${0.32 + physics.filamentGlow.value * 0.4})`;
			ctx.lineWidth = br.hasRibbon ? 1.6 : 0.9;
			ctx.stroke();

			const ptT = (timeSec * physics.pulseSpeed.value + br.phase * 0.2) % 1;
			const px = (1 - ptT) * (1 - ptT) * x0 + 2 * (1 - ptT) * ptT * mx + ptT * ptT * x1;
			const py = (1 - ptT) * (1 - ptT) * y0 + 2 * (1 - ptT) * ptT * my + ptT * ptT * y1;
			ctx.beginPath();
			ctx.arc(px, py, 2.2, 0, Math.PI * 2);
			ctx.fillStyle = `rgba(${colBase}, 0.85)`;
			ctx.fill();
		}
	}
}
