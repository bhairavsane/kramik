// Factory-noise-resilient VAD: separates human speech (250-2200 Hz) from high-frequency whistles/hiss & transient clangs.
export interface VADDecision {
	rms: number;
	noiseFloor: number;
	threshold: number;
	isSpeech: boolean;
	shouldStreamDuringTTS: boolean;
	shouldBargeIn: boolean;
}

const MIN_SPEECH_RMS = 0.052;
const NOISE_MULTIPLIER = 3.2;
const CALIBRATION_FRAMES = 35; // ~1.4s initial floor estimate
const BARGE_IN_STREAK = 3; // 3 x 40ms = 120ms sustained speech to interrupt TTS
const STREAM_STREAK = 2; // 80ms speech onset before forwarding mic audio during TTS

export class FactoryNoiseVAD {
	private noiseFloor = 0.015;
	private calibrationSamples: number[] = [];
	private calibrated = false;
	private speechStreak = 0;
	private freqBuf: Uint8Array<ArrayBuffer> = new Uint8Array(128);

	reset(): void {
		this.noiseFloor = 0.015;
		this.calibrationSamples = [];
		this.calibrated = false;
		this.speechStreak = 0;
	}

	evaluate(samples: Int16Array, rawAnalyser: AnalyserNode | null, sampleRate: number, ttsPlaying: boolean): VADDecision {
		const rms = computeRMS(samples);
		const zcr = computeZCR(samples);

		if (!this.calibrated) {
			this.calibrationSamples.push(rms);
			if (this.calibrationSamples.length >= CALIBRATION_FRAMES) {
				const sorted = [...this.calibrationSamples].sort((a, b) => a - b);
				this.noiseFloor = Math.max(0.005, sorted[Math.floor(sorted.length * 0.5)]);
				this.calibrated = true;
			}
		}

		const threshold = Math.max(MIN_SPEECH_RMS, this.noiseFloor * NOISE_MULTIPLIER);
		const whistleDominant = isWhistleOrHiss(rawAnalyser, this.freqBuf, sampleRate);
		const speechLike = rms > threshold && zcr >= 0.015 && zcr <= 0.30 && !whistleDominant;

		if (speechLike) {
			this.speechStreak++;
		} else {
			this.speechStreak = 0;
			// Continuously adapt noise floor to steady background changes (e.g. cooker whistle starting mid-session).
			if (this.calibrated) {
				const alpha = rms > this.noiseFloor ? 0.06 : 0.02;
				this.noiseFloor = Math.max(0.004, this.noiseFloor * (1 - alpha) + rms * alpha);
			}
		}

		return {
			rms,
			noiseFloor: this.noiseFloor,
			threshold,
			isSpeech: speechLike,
			shouldStreamDuringTTS: !ttsPlaying || this.speechStreak >= STREAM_STREAK,
			shouldBargeIn: ttsPlaying && this.speechStreak >= BARGE_IN_STREAK
		};
	}
}

export function computeRMS(samples: Int16Array): number {
	if (samples.length === 0) return 0;
	let sum = 0;
	for (let i = 0; i < samples.length; i++) {
		const norm = samples[i] / 32768;
		sum += norm * norm;
	}
	return Math.sqrt(sum / samples.length);
}

function computeZCR(samples: Int16Array): number {
	if (samples.length < 2) return 0;
	let crossings = 0;
	for (let i = 1; i < samples.length; i++) {
		if ((samples[i - 1] >= 0 && samples[i] < 0) || (samples[i - 1] < 0 && samples[i] >= 0)) {
			crossings++;
		}
	}
	return crossings / (samples.length - 1);
}

// Detects narrowband high-frequency whistles (>2.3 kHz) or steam hiss outshining speech formants (250-2200 Hz).
function isWhistleOrHiss(analyser: AnalyserNode | null, buf: Uint8Array<ArrayBuffer>, sampleRate: number): boolean {
	if (!analyser || sampleRate <= 0) return false;
	const bins = analyser.frequencyBinCount;
	const target: Uint8Array<ArrayBuffer> = buf.length === bins ? buf : new Uint8Array(bins);
	analyser.getByteFrequencyData(target);

	const binHz = sampleRate / (bins * 2);
	const speechStart = Math.max(1, Math.floor(250 / binHz));
	const speechEnd = Math.min(bins, Math.ceil(2200 / binHz));
	const highStart = Math.min(bins, Math.floor(2400 / binHz));
	const highEnd = Math.min(bins, Math.ceil(7800 / binHz));

	let speechSum = 0;
	for (let i = speechStart; i < speechEnd; i++) speechSum += target[i];
	const speechMean = speechSum / Math.max(1, speechEnd - speechStart);

	let highSum = 0;
	let highPeak = 0;
	for (let i = highStart; i < highEnd; i++) {
		highSum += target[i];
		if (target[i] > highPeak) highPeak = target[i];
	}
	const highMean = highSum / Math.max(1, highEnd - highStart);

	// Pressure cooker whistle: high tonal peak (>2.4kHz) or high-freq hiss exceeding speech-band average.
	return highMean > speechMean * 0.95 || (highPeak > 140 && highPeak > speechMean * 2.6);
}
