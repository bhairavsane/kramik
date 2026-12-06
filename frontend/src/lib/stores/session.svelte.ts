import { AudioEngine } from '$lib/audio/audio-engine';
import { EMPTY_AUDIO_METRICS, type AudioMetrics } from '$lib/audio/audio-telemetry';
import { KramikWSClient, type Citation, type ServerEvent } from '$lib/audio/ws-client';
import { attachCitationsToActiveAgent, createMessage, finalizeStreamingMessage, upsertStreamingMessage } from './session-transcript';
import type { LanguageCode } from './i18n';
import {
	cacheStepsOffline, PHASE_TO_ORGANISM, PLANT_SITES,
	type ConsolePhase, type OrganismState, type PendingGateAction, type SiteOption, type ThemeMode, type TranscriptMessage
} from './session.types';

export { PLANT_SITES };
export type { ConsolePhase, OrganismState, PendingGateAction, SiteOption, ThemeMode, TranscriptMessage };

export class FieldSessionStore {
	theme = $state<ThemeMode>('dark');
	language = $state<LanguageCode>('hinglish');
	connected = $state(false);
	hasConnectedOnce = $state(false);
	liveActive = $state(false);
	muted = $state(false);
	phase = $state<ConsolePhase>('IDLE');
	siteId = $state('plant-pune-02');
	techId = $state('TECH-104');
	rttMs = $state(0);
	pineconeMs = $state(0);
	messages = $state<TranscriptMessage[]>([]);
	pendingGate = $state<PendingGateAction | null>(null);
	lastError = $state<string | null>(null);

	private ws: KramikWSClient | null = null;
	private audio: AudioEngine | null = null;
	private speakingTimer: ReturnType<typeof setTimeout> | null = null;
	private bargeInTimer: ReturnType<typeof setTimeout> | null = null;
	private minAcceptedTurnId = 0;
	private lastNoisePingMs = 0;
	private lastSentNoiseDb = 0;
	private pendingCitations: Citation[] | undefined = undefined;

	get organismState(): OrganismState {
		return PHASE_TO_ORGANISM[this.phase];
	}

	readAudioMetrics(): AudioMetrics {
		return this.audio?.readMetrics() ?? EMPTY_AUDIO_METRICS;
	}

	hasLiveTTSAudio(): boolean {
		return this.audio?.isPlayingTTS() ?? false;
	}

	initTheme(): void {
		if (typeof document === 'undefined') return;
		const saved = localStorage.getItem('kramik_theme');
		this.applyTheme(saved === 'light' ? 'light' : 'dark');
		const savedLang = localStorage.getItem('kramik_lang') as LanguageCode | null;
		if (savedLang && ['en', 'hinglish', 'hi', 'ta'].includes(savedLang)) {
			this.language = savedLang;
		}
	}

	setLanguage(next: LanguageCode): void {
		this.language = next;
		if (typeof localStorage !== 'undefined') {
			localStorage.setItem('kramik_lang', next);
		}
	}

	toggleTheme(): void {
		this.applyTheme(this.theme === 'dark' ? 'light' : 'dark');
	}

	private applyTheme(next: ThemeMode): void {
		this.theme = next;
		if (typeof document !== 'undefined') {
			document.documentElement.setAttribute('data-theme', next);
			localStorage.setItem('kramik_theme', next);
		}
	}

	connectWS(): void {
		if (this.ws && this.connected) return;
		this.ws = new KramikWSClient({
			onOpen: () => {
				this.connected = true;
				this.hasConnectedOnce = true;
				this.minAcceptedTurnId = 0;
				this.lastError = null;
			},
			onClose: () => {
				this.connected = false;
			},
			onEvent: (ev) => this.handleServerEvent(ev),
			onAudio24k: (pcm, turnId) => this.handleAudioDown(pcm, turnId)
		});
		this.ws.connect(this.siteId, this.techId);
	}

	async toggleLiveSession(): Promise<void> {
		if (this.liveActive) {
			this.clearBargeInTimer();
			this.muted = !this.muted;
			this.audio?.setMuted(this.muted);
			this.phase = this.muted ? 'PAUSED' : 'LISTENING';
			return;
		}
		this.connectWS();
		this.ensureAudioEngine();
		try {
			await this.audio!.startCapture();
			this.liveActive = true;
			this.muted = false;
			this.phase = 'LISTENING';
		} catch (err) {
			this.lastError = err instanceof Error ? err.message : 'Microphone unavailable — use text or preset diagnostics';
		}
	}

	private ensureAudioEngine(): void {
		if (this.audio) return;
		this.audio = new AudioEngine({
			onPCMFrame: (pcm) => this.ws?.sendAudio16k(pcm),
			onSpeechActivity: () => this.ws?.sendSpeechActivity(),
			onPlaybackComplete: () => this.settleSpeakingPhase(),
			onNoiseFloor: (db) => {
				const now = performance.now();
				if (now - this.lastNoisePingMs >= 1500 && Math.abs(db - this.lastSentNoiseDb) >= 2) {
					this.lastNoisePingMs = now;
					this.lastSentNoiseDb = db;
					this.ws?.sendNoiseFloor(db);
				}
			}
		});
	}

	interruptVoice(): void {
		this.audio?.flushPlayback();
		this.triggerBargeIn();
	}

	async stopSession(): Promise<void> {
		this.clearBargeInTimer();
		if (this.speakingTimer) {
			clearTimeout(this.speakingTimer);
			this.speakingTimer = null;
		}
		await this.audio?.stop();
		this.audio = null;
		this.liveActive = false;
		this.muted = false;
		this.phase = 'IDLE';
	}

	sendLiveVideoFrame(base64JPEG: string): void {
		if (!this.connected || !base64JPEG) return;
		this.ws?.sendVisionFrame(base64JPEG, '');
	}

	sendTextPrompt(text: string): void {
		const clean = text.trim();
		if (!clean) return;
		this.clearBargeInTimer();
		this.finalizeStreaming('agent');
		this.finalizeStreaming('user');
		this.pushMessage('user', clean);
		this.phase = 'THINKING';
		this.connectWS();
		setTimeout(() => this.ws?.sendTextTurn(clean), this.connected ? 0 : 250);
	}

	sendVisionSnapshot(base64JPEG: string, caption: string, previewDataUrl: string): void {
		this.clearBargeInTimer();
		this.finalizeStreaming('agent');
		this.finalizeStreaming('user');
		this.phase = 'THINKING';
		this.connectWS();
		this.pushMessage('user', caption || 'Component snapshot attached', undefined, previewDataUrl);
		setTimeout(() => this.ws?.sendVisionFrame(base64JPEG, caption), this.connected ? 0 : 250);
	}

	decideGate(decision: 'CONFIRMED' | 'ABORTED'): void {
		if (!this.pendingGate) return;
		this.ws?.sendActionDecision(this.pendingGate.action_id, decision);
	}

	private clearBargeInTimer(): void {
		if (this.bargeInTimer) {
			clearTimeout(this.bargeInTimer);
			this.bargeInTimer = null;
		}
	}

	private triggerBargeIn(): void {
		this.clearBargeInTimer();
		this.phase = 'BARGE_IN';
		this.bargeInTimer = setTimeout(() => {
			this.bargeInTimer = null;
			if (this.phase !== 'BARGE_IN') return;
			if (this.liveActive && !this.muted) this.phase = 'LISTENING';
			else if (!this.liveActive) this.phase = 'IDLE';
		}, 900);
	}

	private handleAudioDown(pcm: Uint8Array, turnId: number): void {
		if (turnId < this.minAcceptedTurnId) return;
		this.ensureAudioEngine();
		this.audio?.playPCM24k(pcm);
		this.enterRespondingWindow(900);
	}

	private enterRespondingWindow(durationMs: number): void {
		this.clearBargeInTimer();
		this.phase = 'SPEAKING';
		if (this.speakingTimer) clearTimeout(this.speakingTimer);
		this.speakingTimer = setTimeout(() => {
			if (!this.hasLiveTTSAudio()) this.settleSpeakingPhase();
		}, durationMs);
	}

	private settleSpeakingPhase(): void {
		if (this.phase !== 'SPEAKING') return;
		this.phase = this.liveActive ? (this.muted ? 'PAUSED' : 'LISTENING') : 'IDLE';
	}

	private finalizeStreaming(role: 'user' | 'agent', citations?: Citation[]): void {
		this.messages = finalizeStreamingMessage(this.messages, role, citations);
	}

	private handleServerEvent(ev: ServerEvent): void {
		if (typeof ev.rtt_ms === 'number' && ev.rtt_ms > 0) this.rttMs = ev.rtt_ms;
		if (typeof ev.pinecone_ms === 'number' && ev.pinecone_ms >= 0) this.pineconeMs = ev.pinecone_ms;

		if (ev.type === 'audio.interrupt') {
			if (typeof ev.turn_id === 'number') {
				this.minAcceptedTurnId = Math.max(this.minAcceptedTurnId, ev.turn_id);
			}
			this.finalizeStreaming('agent');
			this.audio?.flushPlayback();
			this.triggerBargeIn();
		} else if (ev.type === 'rag.citations' && ev.citations?.length) {
			const res = attachCitationsToActiveAgent(this.messages, ev.citations);
			if (res.attached) this.messages = res.updated;
			else this.pendingCitations = ev.citations;
		} else if (ev.type === 'transcript.user' || ev.type === 'transcript.agent') {
			this.handleTranscriptEvent(ev);
		} else if (ev.type === 'action.confirm_required' && ev.action_id) {
			this.pendingGate = {
				action_id: ev.action_id,
				system: ev.system ?? 'SAP_PM',
				operation: ev.operation ?? 'MUTATE',
				summary: ev.summary ?? '',
				payload: ev.payload ?? {},
				expires_in_sec: ev.expires_in_sec ?? 30
			};
		} else if (ev.type === 'action.executed') {
			this.pendingGate = null;
			const ref = ev.reference_id ? ` · ${ev.reference_id}` : '';
			const label = ev.status === 'SUCCESS' ? 'Confirmed in SAP / ServiceNow' : `Action ${ev.status?.toLowerCase() ?? 'updated'}`;
			this.pushMessage('system', `${label}${ref}`);
		}
	}

	private handleTranscriptEvent(ev: ServerEvent): void {
		if (ev.text) this.clearBargeInTimer();
		if (ev.type === 'transcript.user') {
			this.finalizeStreaming('agent');
			const last = this.messages[this.messages.length - 1];
			if (ev.text && last?.role === 'user' && !last.streaming && last.text.trim() === ev.text.trim()) return;
			this.messages = upsertStreamingMessage(this.messages, {
				role: 'user', text: ev.text ?? '', isFinal: Boolean(ev.final), rttMs: this.rttMs, pineconeMs: this.pineconeMs
			});
			if (ev.text && this.phase === 'LISTENING') this.phase = 'THINKING';
			return;
		}
		this.finalizeStreaming('user');
		const cites = ev.citations ?? this.pendingCitations;
		this.pendingCitations = undefined;
		this.messages = upsertStreamingMessage(this.messages, {
			role: 'agent', text: ev.text ?? '', isFinal: Boolean(ev.final), citations: cites, rttMs: this.rttMs, pineconeMs: this.pineconeMs
		});
		if (ev.text && !this.hasLiveTTSAudio()) this.enterRespondingWindow(1600);
		const latest = this.messages[this.messages.length - 1];
		if (ev.final && latest?.role === 'agent' && latest.parsed) cacheStepsOffline(latest.parsed, latest.citations);
	}

	private pushMessage(role: 'user' | 'agent' | 'system', text: string, citations?: Citation[], imagePreview?: string): void {
		this.messages = [
			...this.messages,
			createMessage(role, text, { citations, imagePreview, rttMs: this.rttMs, pineconeMs: this.pineconeMs })
		];
	}
}

export const fieldSession = new FieldSessionStore();
