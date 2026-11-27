import * as THREE from 'three';

export interface BranchCurveSpec {
	id: number;
	curve: THREE.CatmullRomCurve3;
	baseRadius: number;
	freqBand: number; // 0 = low, 1 = mid, 2 = high
	emergeOrder: number; // 0..1
	hasRibbon: boolean;
}

export interface NetworkData {
	branches: BranchCurveSpec[];
	tubeGeometry: THREE.BufferGeometry;
	filamentGeometry: THREE.BufferGeometry;
	particleGeometry: THREE.BufferGeometry;
}

function seededRand(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 0xffffffff;
	};
}

// Builds an asymmetric 1.5:1 open mycelium/fluid branching topology with no central core.
export function generateFluidNetwork(): NetworkData {
	const rand = seededRand(71934);
	const branches: BranchCurveSpec[] = [];

	// Three asymmetric off-axis nodes creating visual islands linked by slender bridges
	const anchors = [
		new THREE.Vector3(-1.05, -0.26, 0.14),
		new THREE.Vector3(-0.18, 0.34, -0.18),
		new THREE.Vector3(0.92, -0.06, 0.16)
	];

	// 1. Long meandering cross-island bridges (establish ~1.5:1 horizontal flow)
	const bridges: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
		[
			new THREE.Vector3(-1.82, -0.08, -0.12),
			anchors[0],
			new THREE.Vector3(-0.48, -0.34, 0.28),
			anchors[1]
		],
		[
			anchors[1],
			new THREE.Vector3(0.28, 0.42, -0.06),
			anchors[2],
			new THREE.Vector3(1.88, 0.24, -0.15)
		],
		[
			new THREE.Vector3(-1.42, 0.44, 0.08),
			new THREE.Vector3(-0.62, 0.08, -0.24),
			new THREE.Vector3(0.34, -0.32, 0.22),
			new THREE.Vector3(1.52, -0.44, 0.05)
		]
	];

	let nextId = 0;
	for (const pts of bridges) {
		branches.push({
			id: nextId++,
			curve: new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.55),
			baseRadius: 0.022 + rand() * 0.012,
			freqBand: 0,
			emergeOrder: 0.08,
			hasRibbon: true
		});
	}

	// 2. Secondary asymmetric forks & tendrils extending into negative space
	for (const anchor of anchors) {
		const armCount = 5;
		for (let a = 0; a < armCount; a++) {
			const dirX = (rand() - 0.44) * 1.45;
			const dirY = (rand() - 0.5) * 0.92;
			const dirZ = (rand() - 0.5) * 0.68;
			const p0 = anchor.clone().add(new THREE.Vector3((rand() - 0.5) * 0.28, (rand() - 0.5) * 0.22, (rand() - 0.5) * 0.2));
			const p1 = p0.clone().add(new THREE.Vector3(dirX * 0.42, dirY * 0.46 + (rand() - 0.5) * 0.22, dirZ * 0.4));
			const p2 = p1.clone().add(new THREE.Vector3(dirX * 0.48 + (rand() - 0.5) * 0.28, dirY * 0.48, dirZ * 0.45));
			const p3 = p2.clone().add(new THREE.Vector3(dirX * 0.36, dirY * 0.34, dirZ * 0.3));
			const id = nextId++;
			branches.push({
				id,
				curve: new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, 'catmullrom', 0.6),
				baseRadius: 0.011 + rand() * 0.014,
				freqBand: a % 2 === 0 ? 1 : 2,
				emergeOrder: 0.2 + rand() * 0.55,
				hasRibbon: a < 3
			});
		}
	}

	const tubeGeometry = buildTaperedTubes(branches);
	const filamentGeometry = buildFineFilaments(branches, rand);
	const particleGeometry = buildPathParticles(branches, rand);

	return { branches, tubeGeometry, filamentGeometry, particleGeometry };
}

// Builds open tapered tubular meshes along primary/secondary branches (never closed balls).
function buildTaperedTubes(branches: BranchCurveSpec[]): THREE.BufferGeometry {
	const segs = 34;
	const radial = 7;
	const positions: number[] = [];
	const normals: number[] = [];
	const progress: number[] = [];
	const branchIds: number[] = [];
	const freqWeights: number[] = [];
	const emergeAttr: number[] = [];
	const indices: number[] = [];
	let vOffset = 0;

	for (const br of branches) {
		const pts = br.curve.getPoints(segs);
		for (let i = 0; i <= segs; i++) {
			const t = i / segs;
			const p = pts[i];
			const tangent = br.curve.getTangent(t).normalize();
			const up = Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
			const n1 = new THREE.Vector3().crossVectors(tangent, up).normalize();
			const n2 = new THREE.Vector3().crossVectors(tangent, n1).normalize();
			const taper = Math.sin(t * Math.PI * 0.92 + 0.08) * (1 - t * 0.55);
			const radius = Math.max(0.0025, br.baseRadius * taper);

			for (let j = 0; j <= radial; j++) {
				const a = (j / radial) * Math.PI * 2;
				const norm = n1.clone().multiplyScalar(Math.cos(a)).addScaledVector(n2, Math.sin(a));
				const v = p.clone().addScaledVector(norm, radius);
				positions.push(v.x, v.y, v.z);
				normals.push(norm.x, norm.y, norm.z);
				progress.push(t);
				branchIds.push(br.id);
				freqWeights.push(br.freqBand);
				emergeAttr.push(br.emergeOrder);
			}
		}
		const ring = radial + 1;
		for (let i = 0; i < segs; i++) {
			for (let j = 0; j < radial; j++) {
				const a = vOffset + i * ring + j;
				const b = a + ring;
				indices.push(a, b, a + 1, b, b + 1, a + 1);
			}
		}
		vOffset += (segs + 1) * ring;
	}

	const geo = new THREE.BufferGeometry();
	geo.setIndex(indices);
	geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
	geo.setAttribute('aProgress', new THREE.Float32BufferAttribute(progress, 1));
	geo.setAttribute('aBranchId', new THREE.Float32BufferAttribute(branchIds, 1));
	geo.setAttribute('aFreqBand', new THREE.Float32BufferAttribute(freqWeights, 1));
	geo.setAttribute('aEmerge', new THREE.Float32BufferAttribute(emergeAttr, 1));
	return geo;
}

// Builds ~95 delicate interconnecting web filaments spanning gaps between separate branches.
function buildFineFilaments(branches: BranchCurveSpec[], rand: () => number): THREE.BufferGeometry {
	const positions: number[] = [];
	const progress: number[] = [];
	const branchIds: number[] = [];
	const emergeAttr: number[] = [];
	const freqAttr: number[] = [];
	const segs = 12;

	for (let k = 0; k < 95; k++) {
		const bA = branches[Math.floor(rand() * branches.length)];
		const bB = branches[Math.floor(rand() * branches.length)];
		const tA = 0.15 + rand() * 0.75;
		const tB = 0.15 + rand() * 0.75;
		const pA = bA.curve.getPoint(tA);
		const pB = bB.curve.getPoint(tB);
		if (pA.distanceTo(pB) < 0.08 || pA.distanceTo(pB) > 1.75) continue;

		const mid = pA.clone().lerp(pB, 0.5).add(
			new THREE.Vector3((rand() - 0.5) * 0.25, (rand() - 0.5) * 0.28, (rand() - 0.5) * 0.2)
		);
		const webCurve = new THREE.CatmullRomCurve3([pA, mid, pB]);
		const pts = webCurve.getPoints(segs);
		const emerge = 0.15 + rand() * 0.85;
		const fBand = k % 3;

		for (let i = 0; i < segs; i++) {
			positions.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
			progress.push(i / segs, (i + 1) / segs);
			branchIds.push(k, k);
			emergeAttr.push(emerge, emerge);
			freqAttr.push(fBand, fBand);
		}
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geo.setAttribute('aProgress', new THREE.Float32BufferAttribute(progress, 1));
	geo.setAttribute('aBranchId', new THREE.Float32BufferAttribute(branchIds, 1));
	geo.setAttribute('aEmerge', new THREE.Float32BufferAttribute(emergeAttr, 1));
	geo.setAttribute('aFreqBand', new THREE.Float32BufferAttribute(freqAttr, 1));
	return geo;
}

// Places microscopic particles along filament trajectories so they travel along branches.
function buildPathParticles(branches: BranchCurveSpec[], rand: () => number): THREE.BufferGeometry {
	const count = 135;
	const positions = new Float32Array(count * 3);
	const tangents = new Float32Array(count * 3);
	const phases = new Float32Array(count);

	for (let i = 0; i < count; i++) {
		const br = branches[i % branches.length];
		const t = rand();
		const p = br.curve.getPoint(t);
		const tan = br.curve.getTangent(t);
		positions[i * 3] = p.x + (rand() - 0.5) * 0.14;
		positions[i * 3 + 1] = p.y + (rand() - 0.5) * 0.12;
		positions[i * 3 + 2] = p.z + (rand() - 0.5) * 0.1;
		tangents[i * 3] = tan.x;
		tangents[i * 3 + 1] = tan.y;
		tangents[i * 3 + 2] = tan.z;
		phases[i] = rand() * Math.PI * 2;
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
	geo.setAttribute('aTangent', new THREE.BufferAttribute(tangents, 3));
	geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
	return geo;
}
