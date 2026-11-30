// Real-time vocal formant, syllabic onset, and spectral centroid extractor for 60/120fps shader physics.
export interface AudioMetrics {
	rms: number;
	low: number; // F1 band (250-800 Hz): jaw opening & chest resonance
	mid: number; // F2 band (800-2400 Hz): vowel formant articulation
	high: number; // F3 band (2400-4500 Hz): consonant sibilance & crispness
	onset: number; // Syllabic plosive attack derivative (0..1)
	centroid: number; // Spectral pitch brightness (0..1)
	noiseFloor: number; // Ambient factory noise floor (0..1) for outer shield ring
	vadActive: boolean;
}

export const EMPTY_AUDIO_METRICS: AudioMetrics = {
	rms: 0,
	low: 0,
	mid: 0,
	high: 0,
	onset: 0,
	centroid: 0.35,
	noiseFloor: 0.08,
	vadActive: false
};

export class AudioTelemetryReader {
	private freqBuf: Uint8Array<ArrayBuffer> = new Uint8Array(128);
	private timeBuf: Float32Array<ArrayBuffer> = new Float32Array(256);
	private envRms = 0;
	private prevRawRms = 0;
	private onsetDecay = 0;

	sample(analyser: AnalyserNode | null, noiseFloor = 0.015, vadActive = false): AudioMetrics {
		if (!analyser) return EMPTY_AUDIO_METRICS;

		if (this.freqBuf.length !== analyser.frequencyBinCount) {
			this.freqBuf = new Uint8Array(analyser.frequencyBinCount);
		}
		if (this.timeBuf.length !== analyser.fftSize) {
			this.timeBuf = new Float32Array(analyser.fftSize);
		}

		analyser.getByteFrequencyData(this.freqBuf);
		analyser.getFloatTimeDomainData(this.timeBuf);

		let sumSq = 0;
		for (let i = 0; i < this.timeBuf.length; i++) {
			const s = this.timeBuf[i];
			sumSq += s * s;
		}
		const rawRms = Math.min(1, Math.sqrt(sumSq / this.timeBuf.length) * 3.4);

		// Asymmetric envelope follower: 6ms instant plosive attack, 140ms smooth vocal release.
		const alpha = rawRms > this.envRms ? 0.72 : 0.14;
		this.envRms += (rawRms - this.envRms) * alpha;

		// Syllabic onset detector spikes on consonant/vowel boundaries.
		const delta = Math.max(0, rawRms - this.prevRawRms);
		this.prevRawRms = rawRms;
		this.onsetDecay = Math.max(this.onsetDecay * 0.82, Math.min(1, delta * 4.2));

		const n = this.freqBuf.length;
		const f1End = Math.max(2, Math.floor(n * 0.12));
		const f2End = Math.max(f1End + 2, Math.floor(n * 0.42));
		const f3End = Math.max(f2End + 2, Math.floor(n * 0.78));

		const low = bandAverage(this.freqBuf, 1, f1End);
		const mid = bandAverage(this.freqBuf, f1End, f2End);
		const high = bandAverage(this.freqBuf, f2End, f3End);
		const centroid = computeSpectralCentroid(this.freqBuf, f3End);

		return {
			rms: this.envRms,
			low,
			mid,
			high,
			onset: this.onsetDecay,
			centroid,
			noiseFloor: Math.min(1, noiseFloor * 6.5),
			vadActive: vadActive || this.envRms > Math.max(0.045, noiseFloor * 3.0)
		};
	}
}

function bandAverage(buf: Uint8Array<ArrayBuffer>, start: number, end: number): number {
	if (end <= start) return 0;
	let sum = 0;
	for (let i = start; i < end; i++) sum += buf[i];
	return Math.min(1, sum / ((end - start) * 185));
}

function computeSpectralCentroid(buf: Uint8Array<ArrayBuffer>, maxBin: number): number {
	let weightedSum = 0;
	let totalWeight = 0;
	const limit = Math.min(buf.length, maxBin);
	for (let i = 1; i < limit; i++) {
		const mag = buf[i];
		weightedSum += i * mag;
		totalWeight += mag;
	}
	if (totalWeight < 10) return 0.35;
	return Math.min(1, Math.max(0, weightedSum / (totalWeight * limit) * 1.8));
}
