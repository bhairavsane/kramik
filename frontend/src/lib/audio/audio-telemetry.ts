// Real-time audio metrics extracted from Web Audio AnalyserNode (mic & TTS playback).
export interface AudioMetrics {
	rms: number;
	low: number;
	mid: number;
	high: number;
	vadActive: boolean;
}

export const EMPTY_AUDIO_METRICS: AudioMetrics = {
	rms: 0,
	low: 0,
	mid: 0,
	high: 0,
	vadActive: false
};

export class AudioTelemetryReader {
	private freqBuf = new Uint8Array(128);
	private timeBuf = new Float32Array(256);

	sample(analyser: AnalyserNode | null, vadThreshold = 0.015): AudioMetrics {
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
		const rms = Math.min(1, Math.sqrt(sumSq / this.timeBuf.length) * 3.2);

		const n = this.freqBuf.length;
		const lowEnd = Math.max(1, Math.floor(n * 0.14));
		const midEnd = Math.max(lowEnd + 1, Math.floor(n * 0.52));

		return {
			rms,
			low: bandAverage(this.freqBuf, 0, lowEnd),
			mid: bandAverage(this.freqBuf, lowEnd, midEnd),
			high: bandAverage(this.freqBuf, midEnd, n),
			vadActive: rms > vadThreshold
		};
	}
}

function bandAverage(buf: Uint8Array, start: number, end: number): number {
	if (end <= start) return 0;
	let sum = 0;
	for (let i = start; i < end; i++) sum += buf[i];
	return Math.min(1, sum / ((end - start) * 200));
}
