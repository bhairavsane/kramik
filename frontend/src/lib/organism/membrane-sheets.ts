import * as THREE from 'three';
import type { BranchCurveSpec } from './network-graph';

// Generates open, twisted, irregular translucent fluid membrane sheets along selected branches.
export function buildMembraneSheetsGeometry(branches: BranchCurveSpec[]): THREE.BufferGeometry {
	const uSteps = 44;
	const vSteps = 10;

	const positions: number[] = [];
	const normals: number[] = [];
	const uvs: number[] = [];
	const branchIds: number[] = [];
	const freqBands: number[] = [];
	const indices: number[] = [];
	let vOffset = 0;

	for (const br of branches) {
		if (!br.hasRibbon) continue;

		const ribbonWidth = 0.14 + (br.id % 4) * 0.055;
		const twistTurns = 1.1 + (br.id % 3) * 0.65;
		const phase = br.id * 1.37;

		for (let i = 0; i <= uSteps; i++) {
			const u = i / uSteps;
			const center = br.curve.getPoint(u);
			const tangent = br.curve.getTangent(u).normalize();
			const refUp = Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
			const binorm = new THREE.Vector3().crossVectors(tangent, refUp).normalize();
			const normal = new THREE.Vector3().crossVectors(binorm, tangent).normalize();

			// Irregular open envelope: pinches to fine edge at ends, widens asymmetrically into folds
			const envelope = Math.sin(u * Math.PI) * (0.55 + 0.45 * Math.sin(u * 5.2 + phase));
			const angle = u * Math.PI * twistTurns + phase;
			const rotB = binorm.clone().multiplyScalar(Math.cos(angle)).addScaledVector(normal, Math.sin(angle));
			const rotN = normal.clone().multiplyScalar(Math.cos(angle)).addScaledVector(binorm, -Math.sin(angle));

			for (let j = 0; j <= vSteps; j++) {
				const vNorm = j / vSteps - 0.5; // -0.5 .. +0.5 (open sheet edges)
				const asymShift = 0.18 * Math.sin(u * 3.8 + phase);
				const lateral = (vNorm + asymShift) * ribbonWidth * envelope * 2.0;
				const cupArch = (0.25 - vNorm * vNorm) * 0.14 * envelope * Math.cos(u * 4.5 + phase);

				const pos = center
					.clone()
					.addScaledVector(rotB, lateral)
					.addScaledVector(rotN, cupArch);

				positions.push(pos.x, pos.y, pos.z);
				normals.push(rotN.x, rotN.y, rotN.z);
				uvs.push(u, j / vSteps);
				branchIds.push(br.id);
				freqBands.push(br.freqBand);
			}
		}

		const row = vSteps + 1;
		for (let i = 0; i < uSteps; i++) {
			for (let j = 0; j < vSteps; j++) {
				const a = vOffset + i * row + j;
				const b = a + row;
				indices.push(a, b, a + 1, b, b + 1, a + 1);
			}
		}
		vOffset += (uSteps + 1) * row;
	}

	const geo = new THREE.BufferGeometry();
	geo.setIndex(indices);
	geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
	geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
	geo.setAttribute('aBranchId', new THREE.Float32BufferAttribute(branchIds, 1));
	geo.setAttribute('aFreqBand', new THREE.Float32BufferAttribute(freqBands, 1));
	geo.computeVertexNormals();
	return geo;
}
