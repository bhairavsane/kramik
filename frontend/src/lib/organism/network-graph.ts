import * as THREE from 'three';

export interface BranchCurveSpec {
	id: number;
	curve: THREE.CatmullRomCurve3;
	baseRadius: number;
	freqBand: number; // 0 = F1 low, 1 = F2 mid, 2 = F3 high
	emergeOrder: number; // 0..1
	hasRibbon: boolean;
	harmonicMode: number; // Chladni standing-wave symmetry order (2, 3, 4, 5, 7)
	tiltEuler: THREE.Euler;
}

export interface NetworkData {
	branches: BranchCurveSpec[];
	tubeGeometry: THREE.BufferGeometry;
	filamentGeometry: THREE.BufferGeometry;
	particleGeometry: THREE.BufferGeometry;
}

// Builds the coaxial "Cymatic Ferro-Lens": harmonic standing-wave rings, acoustic shield reticle & orbital nodes.
export function generateFluidNetwork(): NetworkData {
	const branches: BranchCurveSpec[] = [];

	// 7 Coaxial Cymatic Standing-Wave Rings at precision gimbal inclinations around the optical singularity.
	const ringSpecs: {
		radius: number;
		tubeR: number;
		band: number;
		mode: number;
		emerge: number;
		ribbon: boolean;
		rx: number;
		ry: number;
		rz: number;
	}[] = [
		{ radius: 0.42, tubeR: 0.018, band: 0, mode: 3, emerge: 0.05, ribbon: true, rx: 0.22, ry: -0.18, rz: 0.0 },
		{ radius: 0.58, tubeR: 0.015, band: 1, mode: 4, emerge: 0.12, ribbon: true, rx: -0.34, ry: 0.28, rz: 0.45 },
		{ radius: 0.74, tubeR: 0.014, band: 1, mode: 5, emerge: 0.22, ribbon: true, rx: 0.48, ry: 0.14, rz: -0.32 },
		{ radius: 0.88, tubeR: 0.012, band: 2, mode: 6, emerge: 0.34, ribbon: true, rx: -0.26, ry: -0.44, rz: 0.18 },
		{ radius: 1.02, tubeR: 0.010, band: 2, mode: 7, emerge: 0.46, ribbon: true, rx: 0.15, ry: 0.36, rz: -0.52 },
		{ radius: 0.30, tubeR: 0.016, band: 0, mode: 2, emerge: 0.02, ribbon: true, rx: -0.12, ry: 0.12, rz: 0.25 },
		{ radius: 1.16, tubeR: 0.008, band: 2, mode: 8, emerge: 0.58, ribbon: false, rx: 0.08, ry: -0.08, rz: 0.0 }
	];

	for (let id = 0; id < ringSpecs.length; id++) {
		const spec = ringSpecs[id];
		const tilt = new THREE.Euler(spec.rx, spec.ry, spec.rz);
		const pts = buildHarmonicRingPoints(spec.radius, spec.mode, id, tilt);
		branches.push({
			id,
			curve: new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5),
			baseRadius: spec.tubeR,
			freqBand: spec.band,
			emergeOrder: spec.emerge,
			hasRibbon: spec.ribbon,
			harmonicMode: spec.mode,
			tiltEuler: tilt
		});
	}

	const tubeGeometry = buildCymaticTubes(branches);
	const filamentGeometry = buildReticleAndFilaments(branches);
	const particleGeometry = buildHarmonicParticles(branches);

	return { branches, tubeGeometry, filamentGeometry, particleGeometry };
}

function buildHarmonicRingPoints(radius: number, mode: number, seed: number, tilt: THREE.Euler): THREE.Vector3[] {
	const count = 36;
	const pts: THREE.Vector3[] = [];
	for (let i = 0; i < count; i++) {
		const theta = (i / count) * Math.PI * 2;
		const standing = 1.0 + 0.065 * Math.cos(mode * theta + seed * 1.1);
		const zWave = 0.07 * Math.sin(mode * theta - seed * 0.7);
		const v = new THREE.Vector3(
			Math.cos(theta) * radius * standing,
			Math.sin(theta) * radius * standing,
			zWave
		);
		v.applyEuler(tilt);
		pts.push(v);
	}
	return pts;
}

function buildCymaticTubes(branches: BranchCurveSpec[]): THREE.BufferGeometry {
	const segs = 64;
	const radial = 6;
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
			const up = Math.abs(tangent.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
			const n1 = new THREE.Vector3().crossVectors(tangent, up).normalize();
			const n2 = new THREE.Vector3().crossVectors(tangent, n1).normalize();
			const harmonicPinch = 0.72 + 0.28 * Math.cos(t * Math.PI * 2 * br.harmonicMode);
			const radius = Math.max(0.003, br.baseRadius * harmonicPinch);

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

// Builds the outer machined Factory Noise-Shield Reticle (freqBand=3) + inner synaptic bridges.
function buildReticleAndFilaments(branches: BranchCurveSpec[]): THREE.BufferGeometry {
	const positions: number[] = [];
	const progress: number[] = [];
	const branchIds: number[] = [];
	const emergeAttr: number[] = [];
	const freqAttr: number[] = [];

	// 1. Outer Machined Acoustic Shield Reticle (64 radial dB ticks + segmented perimeter arc)
	const ticks = 64;
	const shieldR = 1.28;
	for (let i = 0; i < ticks; i++) {
		const a = (i / ticks) * Math.PI * 2;
		const isCardinal = i % 16 === 0;
		const isMajor = i % 4 === 0;
		const rIn = isCardinal ? shieldR - 0.11 : isMajor ? shieldR - 0.065 : shieldR - 0.032;
		const rOut = isCardinal ? shieldR + 0.04 : shieldR;
		positions.push(Math.cos(a) * rIn, Math.sin(a) * rIn, 0, Math.cos(a) * rOut, Math.sin(a) * rOut, 0);
		progress.push(0, 1);
		branchIds.push(i, i);
		emergeAttr.push(0.1, 0.1);
		freqAttr.push(3, 3); // Band 3 = Factory Noise-Shield Perimeter
	}

	// 2. Coaxial Synaptic Bridges linking inner & outer harmonic rings
	const bridgeCount = 72;
	for (let k = 0; k < bridgeCount; k++) {
		const bA = branches[k % (branches.length - 1)];
		const bB = branches[(k + 1) % branches.length];
		const t = (k / bridgeCount) % 1;
		const pA = bA.curve.getPoint(t);
		const pB = bB.curve.getPoint((t + 0.08) % 1);
		positions.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
		progress.push(0, 1);
		branchIds.push(k, k);
		emergeAttr.push(0.25 + (k % 5) * 0.12, 0.25 + (k % 5) * 0.12);
		freqAttr.push(k % 3, k % 3);
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geo.setAttribute('aProgress', new THREE.Float32BufferAttribute(progress, 1));
	geo.setAttribute('aBranchId', new THREE.Float32BufferAttribute(branchIds, 1));
	geo.setAttribute('aEmerge', new THREE.Float32BufferAttribute(emergeAttr, 1));
	geo.setAttribute('aFreqBand', new THREE.Float32BufferAttribute(freqAttr, 1));
	return geo;
}

function buildHarmonicParticles(branches: BranchCurveSpec[]): THREE.BufferGeometry {
	const count = 160;
	const positions = new Float32Array(count * 3);
	const tangents = new Float32Array(count * 3);
	const phases = new Float32Array(count);

	for (let i = 0; i < count; i++) {
		const br = branches[i % branches.length];
		const t = (i * 0.6180339887) % 1;
		const p = br.curve.getPoint(t);
		const tan = br.curve.getTangent(t);
		positions[i * 3] = p.x;
		positions[i * 3 + 1] = p.y;
		positions[i * 3 + 2] = p.z;
		tangents[i * 3] = tan.x;
		tangents[i * 3 + 1] = tan.y;
		tangents[i * 3 + 2] = tan.z;
		phases[i] = (i / count) * Math.PI * 2;
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
	geo.setAttribute('aTangent', new THREE.BufferAttribute(tangents, 3));
	geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
	return geo;
}
