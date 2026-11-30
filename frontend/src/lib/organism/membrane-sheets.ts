import * as THREE from 'three';
import type { BranchCurveSpec } from './network-graph';

// Builds nested coaxial Möbius-Chladni caustic ferro-ribbons around the central vocal singularity.
export function buildMembraneSheetsGeometry(branches: BranchCurveSpec[]): THREE.BufferGeometry {
	const uSteps = 72;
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

		const ribbonWidth = 0.15 + (0.045 / (1 + br.id * 0.35));
		const halfTwist = br.harmonicMode; // Möbius standing-wave twist matched to Chladni harmonic mode
		const phase = br.id * 1.047;

		for (let i = 0; i <= uSteps; i++) {
			const u = i / uSteps;
			const theta = u * Math.PI * 2;
			const center = br.curve.getPoint(u);
			const tangent = br.curve.getTangent(u).normalize();
			const radialOut = center.clone().normalize();
			const binorm = new THREE.Vector3().crossVectors(tangent, radialOut).normalize();
			const normal = new THREE.Vector3().crossVectors(binorm, tangent).normalize();

			// Chladni standing-wave nodal envelope: pinches at harmonic nodes, blooms at antinodes
			const nodalEnvelope = 0.48 + 0.52 * Math.abs(Math.cos(theta * br.harmonicMode * 0.5 + phase));
			const twistAngle = theta * (halfTwist * 0.5) + phase;
			const rotB = binorm.clone().multiplyScalar(Math.cos(twistAngle)).addScaledVector(normal, Math.sin(twistAngle));
			const rotN = normal.clone().multiplyScalar(Math.cos(twistAngle)).addScaledVector(binorm, -Math.sin(twistAngle));

			for (let j = 0; j <= vSteps; j++) {
				const vNorm = j / vSteps - 0.5;
				const lateral = vNorm * ribbonWidth * nodalEnvelope * 2.1;
				const lensCurvature = (0.25 - vNorm * vNorm) * 0.11 * nodalEnvelope;

				const pos = center
					.clone()
					.addScaledVector(rotB, lateral)
					.addScaledVector(rotN, lensCurvature);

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
