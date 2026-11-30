// Factory-noise-resilient VAD: separates human speech formants from whistles, tonal alarms, echo & steady machinery.
export interface VADDecision {
	rms: number;
	noiseFloor: number;
	threshold: number;
	isSpeech: boolean;
	shouldStreamAudio: boolean;
	shouldDuckTTS: boolean;
	shouldBargeIn: boolean;
}

const MIN_SPEECH_RMS = 0.048;
const NOISE_MULTIPLIER = 3.0;
const CALIBRATION_FRAMES = 30; // ~1.2s initial floor estimate
const STREAM_STREAK = 2; // 80ms speech onset before opening gate
const DUCK_STREAK = 3; // 120ms to softly duck TTS volume (reversible if transient/backchannel)
const BARGE_IN_STREAK = 7; // 280ms sustained syllabic speech to hard-interrupt TTS
const HANGOVER_FRAMES = 22; // 880ms trailing silence tail so Gemini detects end-of-turn cleanly

export class FactoryNoiseVAD {
	private noiseFloor = 0.015;
	private calibrationSamples: number[] = [];
	private calibrated = false;
	private speechStreak = 0;
	private hangoverLeft = 0;
	private rmsHistory: number[] = [];
	private freqBuf: Uint8Array<ArrayBuffer> = new Uint8Array(128);

	reset(): void {
		this.noiseFloor = 0.015;
		this.calibrationSamples = [];
		this.calibrated = false;
		this.speechStreak = 0;
		this.hangoverLeft = 0;
		this.rmsHistory = [];
	}

	getNoiseFloor(): number {
		return this.noiseFloor;
	}

	evaluate(
		samples: Int16Array,
		rawAnalyser: AnalyserNode | null,
		sampleRate: number,
		ttsPlaying: boolean,
		ttsRms = 0
	): VADDecision {
		const rms = computeRMS(samples);
		const zcr = computeZCR(samples);
		this.updateCalibration(rms);

		// Elevate threshold during TTS playback to reject reverberant cabinet/wall slapback echo.
		const echoGuard = ttsPlaying ? 1.35 + ttsRms * 0.32 : 1.0;
		const baseThreshold = Math.max(MIN_SPEECH_RMS, this.noiseFloor * NOISE_MULTIPLIER);
		const threshold = baseThreshold * echoGuard;

		const nonSpeechTone = isWhistleOrTonalAlarm(rawAnalyser, this.freqBuf, sampleRate);
		const speechLike = rms > threshold && zcr >= 0.015 && zcr <= 0.32 && !nonSpeechTone;

		this.updateStreakAndFloor(rms, speechLike);

		return {
			rms,
			noiseFloor: this.noiseFloor,
			threshold,
			isSpeech: speechLike,
			shouldStreamAudio: this.speechStreak >= STREAM_STREAK || this.hangoverLeft > 0,
			shouldDuckTTS: ttsPlaying && this.speechStreak >= DUCK_STREAK,
			shouldBargeIn: ttsPlaying && this.speechStreak >= BARGE_IN_STREAK
		};
	}

	private updateCalibration(rms: number): void {
		if (this.calibrated) return;
		this.calibrationSamples.push(rms);
		if (this.calibrationSamples.length >= CALIBRATION_FRAMES) {
			const sorted = [...this.calibrationSamples].sort((a, b) => a - b);
			this.noiseFloor = Math.max(0.005, sorted[Math.floor(sorted.length * 0.45)]);
			this.calibrated = true;
		}
	}

	private updateStreakAndFloor(rms: number, speechLike: boolean): void {
		this.rmsHistory.push(rms);
		if (this.rmsHistory.length > 40) this.rmsHistory.shift();

		if (speechLike) {
			this.speechStreak++;
			this.hangoverLeft = HANGOVER_FRAMES;
			// Unfreeze noise floor if steady unmodulated machinery (e.g. compressor) turned on mid-session.
			if (this.speechStreak > 38 && isSteadyMachineryDrone(this.rmsHistory)) {
				this.noiseFloor = Math.min(0.18, rms * 0.82);
				this.speechStreak = 0;
			}
			return;
		}

		this.speechStreak = 0;
		if (this.hangoverLeft > 0) this.hangoverLeft--;
		if (this.calibrated) {
			const alpha = rms > this.noiseFloor ? 0.05 : 0.025;
			this.noiseFloor = Math.max(0.004, Math.min(0.18, this.noiseFloor * (1 - alpha) + rms * alpha));
		}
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

// Human speech has syllabic amplitude modulation (CV > 0.22); steady blowers/compressors have flat RMS.
function isSteadyMachineryDrone(history: number[]): boolean {
	if (history.length < 30) return false;
	let sum = 0;
	for (let i = 0; i < history.length; i++) sum += history[i];
	const mean = sum / history.length;
	if (mean < 0.01) return false;
	let variance = 0;
	for (let i = 0; i < history.length; i++) {
		const d = history[i] - mean;
		variance += d * d;
	}
	const cv = Math.sqrt(variance / history.length) / mean;
	return cv < 0.17;
}

// Rejects high-frequency steam/cooker whistles (>2.3kHz) AND narrowband tonal backup alarms (950-2200Hz).
function isWhistleOrTonalAlarm(
	analyser: AnalyserNode | null,
	buf: Uint8Array<ArrayBuffer>,
	sampleRate: number
): boolean {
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
	let speechPeak = 0;
	for (let i = speechStart; i < speechEnd; i++) {
		speechSum += target[i];
		if (target[i] > speechPeak) speechPeak = target[i];
	}
	const speechMean = speechSum / Math.max(1, speechEnd - speechStart);

	let highSum = 0;
	let highPeak = 0;
	for (let i = highStart; i < highEnd; i++) {
		highSum += target[i];
		if (target[i] > highPeak) highPeak = target[i];
	}
	const highMean = highSum / Math.max(1, highEnd - highStart);

	const isWhistle = highMean > speechMean * 0.95 || (highPeak > 140 && highPeak > speechMean * 2.6);
	const isNarrowbandSiren = speechPeak > 175 && speechPeak > speechMean * 4.1;
	return isWhistle || isNarrowbandSiren;
}
