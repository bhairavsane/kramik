// Web Audio engine: continuous 16kHz PCM capture, soft TTS ducking, AEC-routed 24kHz playback, and instant flush.
import { AudioTelemetryReader, EMPTY_AUDIO_METRICS, type AudioMetrics } from './audio-telemetry';
import { FactoryNoiseVAD, type VADDecision } from './audio-vad';

export interface AudioCallbacks {
	onPCMFrame: (pcmBytes: Uint8Array) => void;
	onSpeechActivity?: () => void;
	onPlaybackComplete?: () => void;
	onNoiseFloor?: (db: number) => void;
}

export class AudioEngine {
	private ctx: AudioContext | null = null;
	private stream: MediaStream | null = null;
	private worklet: AudioWorkletNode | null = null;
	private rawAnalyser: AnalyserNode | null = null;
	private micAnalyser: AnalyserNode | null = null;
	private ttsAnalyser: AnalyserNode | null = null;
	private ttsGain: GainNode | null = null;
	private ttsMediaDest: MediaStreamAudioDestinationNode | null = null;
	private ttsAudioEl: HTMLAudioElement | null = null;
	private telemetry = new AudioTelemetryReader();
	private vad = new FactoryNoiseVAD();
	private isDucked = false;
	private duckStartedAtMs = 0;
	private duckTimedOut = false;
	private lastVadActive = false;
	private playHead = 0;
	private activeSources = new Set<AudioBufferSourceNode>();
	private ttsTimeBuf: Float32Array<ArrayBuffer> = new Float32Array(128);
	private callbacks: AudioCallbacks;
	private isMuted = false;
	private lastSpeechPingMs = 0;

	constructor(callbacks: AudioCallbacks) {
		this.callbacks = callbacks;
	}

	isPlayingTTS(): boolean {
		return this.activeSources.size > 0;
	}

	readMetrics(): AudioMetrics {
		const playing = this.activeSources.size > 0;
		const active = playing ? this.ttsAnalyser : this.micAnalyser;
		if (!active) return EMPTY_AUDIO_METRICS;
		return this.telemetry.sample(active, this.vad.getNoiseFloor(), playing || this.lastVadActive);
	}

	setMuted(muted: boolean): void {
		this.isMuted = muted;
	}

	async startCapture(): Promise<void> {
		this.vad.reset();
		this.isDucked = false;
		this.duckTimedOut = false;
		await this.ensureContext();
		if (!this.ctx) return;

		this.setupCaptureGraph(this.ctx);
		this.ensureTTSNodes(this.ctx);
		this.stream = await navigator.mediaDevices.getUserMedia({
			audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false }
		});

		const workletUrl = new URL('./pcm-capture.worklet.js', import.meta.url);
		await this.ctx.audioWorklet.addModule(workletUrl);
		const source = this.ctx.createMediaStreamSource(this.stream);
		this.worklet = new AudioWorkletNode(this.ctx, 'pcm-capture-processor');
		this.worklet.port.onmessage = (ev: MessageEvent<ArrayBuffer>) => this.handleWorkletFrame(ev.data);

		const highPass = this.createBiquad(this.ctx, 'highpass', 175, 0.707);
		const lowPass = this.createBiquad(this.ctx, 'lowpass', 3600, 0.85);
		source.connect(this.rawAnalyser!);
		source.connect(highPass);
		highPass.connect(lowPass);
		lowPass.connect(this.micAnalyser!);
		this.micAnalyser!.connect(this.worklet);
	}

	private handleWorkletFrame(buf: ArrayBuffer): void {
		if (this.isMuted) return;
		const pcm = new Uint8Array(buf);
		const samples = new Int16Array(buf);
		const ttsPlaying = this.activeSources.size > 0;
		const ttsRms = ttsPlaying ? this.measureTtsRms() : 0;
		const decision = this.vad.evaluate(samples, this.rawAnalyser, this.ctx?.sampleRate ?? 48000, ttsPlaying, ttsRms);

		this.lastVadActive = decision.isSpeech;
		this.applyVadActions(decision, ttsPlaying);
		// Always stream continuous 16kHz PCM so Gemini Live's server-side VAD detects turns and barge-in.
		this.callbacks.onPCMFrame(pcm);
	}

	private applyVadActions(decision: VADDecision, ttsPlaying: boolean): void {
		if (decision.isSpeech) {
			const nowMs = performance.now();
			if (nowMs - this.lastSpeechPingMs >= 400) {
				this.lastSpeechPingMs = nowMs;
				this.callbacks.onSpeechActivity?.();
			}
		}
		this.updateDucking(decision, ttsPlaying);
		if (this.callbacks.onNoiseFloor) {
			const db = Math.max(-60, Math.min(0, Math.round(20 * Math.log10(decision.noiseFloor + 1e-4))));
			this.callbacks.onNoiseFloor(db);
		}
	}

	private updateDucking(decision: VADDecision, ttsPlaying: boolean): void {
		if (!ttsPlaying) {
			this.duckTimedOut = false;
			this.setDucking(false);
			return;
		}
		const nowMs = performance.now();
		if (!decision.shouldDuckTTS) {
			this.duckTimedOut = false;
			if (this.isDucked && nowMs - this.duckStartedAtMs >= 200 && !decision.isSpeech) {
				this.setDucking(false);
			}
			return;
		}
		if (!this.isDucked && !this.duckTimedOut) {
			this.duckStartedAtMs = nowMs;
			this.setDucking(true);
			return;
		}
		// If server audio.interrupt doesn't arrive within 380ms, smoothly unduck so transient noise never silences TTS.
		if (this.isDucked && nowMs - this.duckStartedAtMs >= 380) {
			this.duckTimedOut = true;
			this.setDucking(false);
		}
	}

	playPCM24k(pcmBytes: Uint8Array): void {
		if (!this.ctx) this.ctx = new AudioContext();
		this.ensureTTSNodes(this.ctx);
		if (this.ctx.state === 'suspended') void this.ctx.resume();

		const sampleCount = Math.floor(pcmBytes.byteLength / 2);
		if (sampleCount === 0) return;

		const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, pcmBytes.byteLength);
		const audioBuf = this.ctx.createBuffer(1, sampleCount, 24000);
		const channel = audioBuf.getChannelData(0);
		for (let i = 0; i < sampleCount; i++) channel[i] = view.getInt16(i * 2, true) / 32768;

		const src = this.ctx.createBufferSource();
		src.buffer = audioBuf;
		src.connect(this.ttsGain!);

		const startAt = Math.max(this.ctx.currentTime + 0.02, this.playHead);
		this.playHead = startAt + audioBuf.duration;
		this.activeSources.add(src);
		src.onended = () => {
			this.activeSources.delete(src);
			if (this.activeSources.size === 0) {
				this.setDucking(false);
				this.callbacks.onPlaybackComplete?.();
			}
		};
		src.start(startAt);
	}

	flushPlayback(): void {
		for (const src of this.activeSources) {
			try { src.stop(); } catch { /* already stopped */ }
		}
		this.activeSources.clear();
		this.duckTimedOut = false;
		this.setDucking(false);
		if (this.ctx) this.playHead = this.ctx.currentTime;
	}

	async stop(): Promise<void> {
		this.flushPlayback();
		this.worklet?.disconnect();
		this.worklet = null;
		if (this.ttsAudioEl) {
			this.ttsAudioEl.pause();
			this.ttsAudioEl.srcObject = null;
			this.ttsAudioEl = null;
		}
		this.ttsMediaDest = null;
		if (this.stream) {
			for (const track of this.stream.getTracks()) track.stop();
			this.stream = null;
		}
		if (this.ctx) {
			await this.ctx.close();
			this.ctx = null;
			this.rawAnalyser = null;
			this.micAnalyser = null;
			this.ttsAnalyser = null;
			this.ttsGain = null;
		}
	}

	private async ensureContext(): Promise<void> {
		if (!this.ctx) this.ctx = new AudioContext();
		if (this.ctx.state === 'suspended') await this.ctx.resume();
	}

	private setupCaptureGraph(ctx: AudioContext): void {
		this.rawAnalyser = ctx.createAnalyser();
		this.rawAnalyser.fftSize = 256;
		this.rawAnalyser.smoothingTimeConstant = 0.35;
		this.micAnalyser = ctx.createAnalyser();
		this.micAnalyser.fftSize = 256;
		this.micAnalyser.smoothingTimeConstant = 0.22;
	}

	private ensureTTSNodes(ctx: AudioContext): void {
		if (this.ttsAnalyser && this.ttsGain) return;
		this.ttsGain = ctx.createGain();
		this.ttsAnalyser = ctx.createAnalyser();
		this.ttsAnalyser.fftSize = 256;
		this.ttsAnalyser.smoothingTimeConstant = 0.22;
		this.ttsGain.connect(this.ttsAnalyser);

		// Route TTS via MediaStreamAudioDestinationNode -> HTMLAudioElement so Chromium's browser AEC cancels speaker echo.
		if (typeof ctx.createMediaStreamDestination === 'function' && typeof Audio !== 'undefined') {
			const dest = ctx.createMediaStreamDestination();
			const el = new Audio();
			el.srcObject = dest.stream;
			this.ttsAnalyser.connect(dest);
			this.ttsMediaDest = dest;
			this.ttsAudioEl = el;
			void el.play().catch(() => {
				if (this.ttsAnalyser && this.ctx === ctx) {
					try { this.ttsAnalyser.disconnect(dest); } catch { /* ignore */ }
					this.ttsAnalyser.connect(ctx.destination);
				}
			});
			return;
		}
		this.ttsAnalyser.connect(ctx.destination);
	}

	private setDucking(duck: boolean): void {
		if (this.isDucked === duck || !this.ttsGain || !this.ctx) return;
		this.isDucked = duck;
		this.ttsGain.gain.setTargetAtTime(duck ? 0.25 : 1.0, this.ctx.currentTime, duck ? 0.025 : 0.075);
	}

	private measureTtsRms(): number {
		if (!this.ttsAnalyser) return 0;
		this.ttsAnalyser.getFloatTimeDomainData(this.ttsTimeBuf);
		let sum = 0;
		for (let i = 0; i < this.ttsTimeBuf.length; i++) sum += this.ttsTimeBuf[i] * this.ttsTimeBuf[i];
		return Math.sqrt(sum / this.ttsTimeBuf.length);
	}

	private createBiquad(ctx: AudioContext, type: BiquadFilterType, freq: number, q: number): BiquadFilterNode {
		const f = ctx.createBiquadFilter();
		f.type = type;
		f.frequency.value = freq;
		f.Q.value = q;
		return f;
	}
}
