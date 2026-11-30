// Web Audio engine: 16kHz PCM capture with speech-bandpass & whistle-resistant VAD, 24kHz jitter playback, and <80ms barge-in flush.
import { AudioTelemetryReader, EMPTY_AUDIO_METRICS, type AudioMetrics } from './audio-telemetry';
import { FactoryNoiseVAD } from './audio-vad';

export interface AudioCallbacks {
	onPCMFrame: (pcmBytes: Uint8Array) => void;
	onBargeIn: () => void;
	onSpeechActivity?: () => void;
	onNoiseFloor?: (db: number) => void;
}

export class AudioEngine {
	private ctx: AudioContext | null = null;
	private stream: MediaStream | null = null;
	private worklet: AudioWorkletNode | null = null;
	private rawAnalyser: AnalyserNode | null = null;
	private micAnalyser: AnalyserNode | null = null;
	private ttsAnalyser: AnalyserNode | null = null;
	private telemetry = new AudioTelemetryReader();
	private vad = new FactoryNoiseVAD();
	private preRoll: Uint8Array[] = [];
	private wasGated = true;
	private playHead = 0;
	private activeSources = new Set<AudioBufferSourceNode>();
	private callbacks: AudioCallbacks;
	private isMuted = false;
	private lastSpeechPingMs = 0;

	constructor(callbacks: AudioCallbacks) {
		this.callbacks = callbacks;
	}

	getAnalyser(): AnalyserNode | null {
		return this.activeSources.size > 0 ? this.ttsAnalyser : this.micAnalyser;
	}

	isPlayingTTS(): boolean {
		return this.activeSources.size > 0;
	}

	readMetrics(): AudioMetrics {
		const active = this.activeSources.size > 0 ? this.ttsAnalyser : this.micAnalyser;
		if (!active) return EMPTY_AUDIO_METRICS;
		return this.telemetry.sample(active);
	}

	setMuted(muted: boolean): void {
		this.isMuted = muted;
	}

	async startCapture(): Promise<void> {
		this.vad.reset();
		this.preRoll = [];
		this.wasGated = true;
		if (!this.ctx) {
			this.ctx = new AudioContext();
		}
		if (this.ctx.state === 'suspended') {
			await this.ctx.resume();
		}
		this.rawAnalyser = this.ctx.createAnalyser();
		this.rawAnalyser.fftSize = 256;
		this.rawAnalyser.smoothingTimeConstant = 0.4;

		this.micAnalyser = this.ctx.createAnalyser();
		this.micAnalyser.fftSize = 256;
		this.micAnalyser.smoothingTimeConstant = 0.72;

		// Speech-band conditioning (180 Hz - 3400 Hz) strips machinery rumble and high-pitched cooker/steam whistles.
		const highPass = this.ctx.createBiquadFilter();
		highPass.type = 'highpass';
		highPass.frequency.value = 180;
		highPass.Q.value = 0.707;

		const lowPass = this.ctx.createBiquadFilter();
		lowPass.type = 'lowpass';
		lowPass.frequency.value = 3400;
		lowPass.Q.value = 0.707;

		this.stream = await navigator.mediaDevices.getUserMedia({
			audio: {
				echoCancellation: true,
				noiseSuppression: true,
				autoGainControl: true
			}
		});

		const workletUrl = new URL('./pcm-capture.worklet.js', import.meta.url);
		await this.ctx.audioWorklet.addModule(workletUrl);
		const source = this.ctx.createMediaStreamSource(this.stream);
		this.worklet = new AudioWorkletNode(this.ctx, 'pcm-capture-processor');

		this.worklet.port.onmessage = (ev: MessageEvent<ArrayBuffer>) => {
			if (this.isMuted) return;
			const pcm = new Uint8Array(ev.data);
			const samples = new Int16Array(ev.data);
			const ttsPlaying = this.activeSources.size > 0;
			const decision = this.vad.evaluate(samples, this.rawAnalyser, this.ctx?.sampleRate ?? 48000, ttsPlaying);

			if (decision.isSpeech) {
				const nowMs = performance.now();
				if (nowMs - this.lastSpeechPingMs >= 400) {
					this.lastSpeechPingMs = nowMs;
					this.callbacks.onSpeechActivity?.();
				}
			}
			if (decision.shouldBargeIn) {
				this.flushPlayback();
				this.callbacks.onBargeIn();
			}
			if (this.callbacks.onNoiseFloor) {
				const db = Math.max(-60, Math.min(0, Math.round(20 * Math.log10(decision.rms + 1e-4))));
				this.callbacks.onNoiseFloor(db);
			}
			if (decision.shouldStreamDuringTTS) {
				if (this.wasGated && this.preRoll.length > 0) {
					for (const frame of this.preRoll) this.callbacks.onPCMFrame(frame);
					this.preRoll = [];
				}
				this.wasGated = false;
				this.callbacks.onPCMFrame(pcm);
			} else {
				this.wasGated = true;
				this.preRoll.push(pcm);
				if (this.preRoll.length > 2) this.preRoll.shift();
			}
		};

		source.connect(this.rawAnalyser);
		source.connect(highPass);
		highPass.connect(lowPass);
		lowPass.connect(this.micAnalyser);
		this.micAnalyser.connect(this.worklet);
	}

	playPCM24k(pcmBytes: Uint8Array): void {
		if (!this.ctx) {
			this.ctx = new AudioContext();
		}
		if (!this.ttsAnalyser) {
			this.ttsAnalyser = this.ctx.createAnalyser();
			this.ttsAnalyser.fftSize = 256;
			this.ttsAnalyser.smoothingTimeConstant = 0.75;
			this.ttsAnalyser.connect(this.ctx.destination);
		}
		if (this.ctx.state === 'suspended') {
			void this.ctx.resume();
		}
		const sampleCount = Math.floor(pcmBytes.byteLength / 2);
		if (sampleCount === 0) return;

		const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, pcmBytes.byteLength);
		const audioBuf = this.ctx.createBuffer(1, sampleCount, 24000);
		const channel = audioBuf.getChannelData(0);
		for (let i = 0; i < sampleCount; i++) {
			channel[i] = view.getInt16(i * 2, true) / 32768;
		}

		const src = this.ctx.createBufferSource();
		src.buffer = audioBuf;
		src.connect(this.ttsAnalyser);

		const now = this.ctx.currentTime;
		const startAt = Math.max(now + 0.02, this.playHead);
		this.playHead = startAt + audioBuf.duration;
		this.activeSources.add(src);
		src.onended = () => this.activeSources.delete(src);
		src.start(startAt);
	}

	flushPlayback(): void {
		for (const src of this.activeSources) {
			try {
				src.stop();
			} catch {
				// Already ended
			}
		}
		this.activeSources.clear();
		if (this.ctx) {
			this.playHead = this.ctx.currentTime;
		}
	}

	async stop(): Promise<void> {
		this.flushPlayback();
		if (this.worklet) {
			this.worklet.disconnect();
			this.worklet = null;
		}
		if (this.stream) {
			for (const track of this.stream.getTracks()) {
				track.stop();
			}
			this.stream = null;
		}
		if (this.ctx) {
			await this.ctx.close();
			this.ctx = null;
			this.rawAnalyser = null;
			this.micAnalyser = null;
			this.ttsAnalyser = null;
		}
	}
}
