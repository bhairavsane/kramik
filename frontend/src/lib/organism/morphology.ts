import * as THREE from 'three';

function seededRand(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 0xffffffff;
	};
}

// Builds curved branching dendritic filaments connecting an asymmetric nucleus to the inner membrane.
export function buildFilamentGeometry(branchCount = 42, segmentsPerBranch = 12): THREE.BufferGeometry {
	const rand = seededRand(40219);
	const positions: number[] = [];
	const progress: number[] = [];
	const seeds: number[] = [];

	const nucleus = new THREE.Vector3(0.08, -0.04, 0.03);

	for (let b = 0; b < branchCount; b++) {
		const theta = rand() * Math.PI * 2;
		const phi = Math.acos(2 * rand() - 1);
		const dir = new THREE.Vector3(
			Math.sin(phi) * Math.cos(theta) * 1.12,
			Math.cos(phi) * 0.88,
			Math.sin(phi) * Math.sin(theta)
		).normalize();

		const swirl = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(0.24);
		const maxLen = 0.68 + rand() * 0.36;
		const branchSeed = rand();

		let prev = nucleus.clone();
		for (let s = 1; s <= segmentsPerBranch; s++) {
			const t = s / segmentsPerBranch;
			const curve = dir.clone().multiplyScalar(t * maxLen).addScaledVector(swirl, Math.sin(t * Math.PI));
			const next = nucleus.clone().add(curve);

			positions.push(prev.x, prev.y, prev.z, next.x, next.y, next.z);
			progress.push((s - 1) / segmentsPerBranch, t);
			seeds.push(branchSeed, branchSeed);

			// Add delicate secondary sub-filaments near outer nodes
			if (s === Math.floor(segmentsPerBranch * 0.65) && rand() > 0.35) {
				const forkDir = dir.clone().add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.7)).normalize();
				const tip = next.clone().addScaledVector(forkDir, 0.24);
				positions.push(next.x, next.y, next.z, tip.x, tip.y, tip.z);
				progress.push(t, Math.min(1, t + 0.22));
				seeds.push(branchSeed, branchSeed);
			}
			prev = next;
		}
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geo.setAttribute('aProgress', new THREE.Float32BufferAttribute(progress, 1));
	geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
	return geo;
}

// Builds fine microscopic bioluminescent particles suspended inside and around the membrane.
export function buildParticleGeometry(count = 160): THREE.BufferGeometry {
	const rand = seededRand(88103);
	const positions = new Float32Array(count * 3);
	const phases = new Float32Array(count);

	for (let i = 0; i < count; i++) {
		const theta = rand() * Math.PI * 2;
		const phi = Math.acos(2 * rand() - 1);
		const radius = 0.28 + Math.pow(rand(), 0.7) * 1.15;
		positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius * 1.15;
		positions[i * 3 + 1] = Math.cos(phi) * radius * 0.92;
		positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
		phases[i] = rand() * Math.PI * 2;
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
	geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
	return geo;
}
