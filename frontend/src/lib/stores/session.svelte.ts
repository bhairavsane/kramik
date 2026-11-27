import { AudioEngine } from '$lib/audio/audio-engine';
import { EMPTY_AUDIO_METRICS, type AudioMetrics } from '$lib/audio/audio-telemetry';
import { KramikWSClient, type Citation, type ServerEvent } from '$lib/audio/ws-client';
import { parseAgentResponse, type ParsedAgentTurn } from './response-parser';
import {
	cacheStepsOffline,
	PLANT_SITES,
	type ConsolePhase,
	type OrganismState,
	type PendingGateAction,
	type SiteOption,
	type ThemeMode,
	type TranscriptMessage
} from './session.types';

export { PLANT_SITES };
export type { ConsolePhase, OrganismState, PendingGateAction, SiteOption, ThemeMode, TranscriptMessage };

export class FieldSessionStore {
	theme = $state<ThemeMode>('dark');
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

	get organismState(): OrganismState {
		switch (this.phase) {
			case 'LISTENING':
				return 'listening';
			case 'THINKING':
				return 'thinking';
			case 'SPEAKING':
				return 'responding';
			case 'BARGE_IN':
				return 'interrupted';
			default:
				return 'dormant';
		}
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
				this.lastError = null;
			},
			onClose: () => {
				this.connected = false;
			},
			onEvent: (ev) => this.handleServerEvent(ev),
			onAudio24k: (pcm) => this.handleAudioDown(pcm)
		});
		this.ws.connect(this.siteId, this.techId);
	}

	async toggleLiveSession(): Promise<void> {
		if (this.liveActive) {
			this.muted = !this.muted;
			this.audio?.setMuted(this.muted);
			this.phase = this.muted ? 'PAUSED' : 'LISTENING';
			return;
		}
		this.connectWS();
		if (!this.audio) {
			this.audio = new AudioEngine({
				onPCMFrame: (pcm) => this.ws?.sendAudio16k(pcm),
				onBargeIn: () => this.triggerBargeIn()
			});
		}
		try {
			await this.audio.startCapture();
			this.liveActive = true;
			this.muted = false;
			this.phase = 'LISTENING';
		} catch (err) {
			this.lastError = err instanceof Error ? err.message : 'Microphone unavailable — use text or preset diagnostics';
		}
	}

	interruptVoice(): void {
		this.audio?.flushPlayback();
		this.triggerBargeIn();
	}

	async stopSession(): Promise<void> {
		await this.audio?.stop();
		this.audio = null;
		this.ws?.close();
		this.ws = null;
		this.liveActive = false;
		this.muted = false;
		this.connected = false;
		this.phase = 'IDLE';
	}

	sendTextPrompt(text: string): void {
		const clean = text.trim();
		if (!clean) return;
		this.phase = 'THINKING';
		this.connectWS();
		setTimeout(() => {
			this.ws?.sendTextTurn(clean);
		}, this.connected ? 0 : 250);
	}

	sendVisionSnapshot(base64JPEG: string, caption: string, previewDataUrl: string): void {
		this.phase = 'THINKING';
		this.connectWS();
		this.pushMessage('user', caption || 'Component snapshot attached', undefined, previewDataUrl);
		setTimeout(() => {
			this.ws?.sendVisionFrame(base64JPEG, caption);
		}, this.connected ? 0 : 250);
	}

	decideGate(decision: 'CONFIRMED' | 'ABORTED'): void {
		if (!this.pendingGate) return;
		this.ws?.sendActionDecision(this.pendingGate.action_id, decision);
	}

	private triggerBargeIn(): void {
		this.phase = 'BARGE_IN';
		setTimeout(() => {
			if (this.liveActive && !this.muted) this.phase = 'LISTENING';
			else if (!this.liveActive) this.phase = 'IDLE';
		}, 900);
	}

	private handleAudioDown(pcm: Uint8Array): void {
		this.audio?.playPCM24k(pcm);
		this.enterRespondingWindow(900);
	}

	private enterRespondingWindow(durationMs: number): void {
		this.phase = 'SPEAKING';
		if (this.speakingTimer) clearTimeout(this.speakingTimer);
		this.speakingTimer = setTimeout(() => {
			if (this.liveActive) this.phase = this.muted ? 'PAUSED' : 'LISTENING';
			else this.phase = 'IDLE';
		}, durationMs);
	}

	private handleServerEvent(ev: ServerEvent): void {
		if (typeof ev.rtt_ms === 'number' && ev.rtt_ms > 0) this.rttMs = ev.rtt_ms;
		if (typeof ev.pinecone_ms === 'number' && ev.pinecone_ms >= 0) this.pineconeMs = ev.pinecone_ms;

		if (ev.type === 'audio.interrupt') {
			this.audio?.flushPlayback();
			this.triggerBargeIn();
		} else if (ev.type === 'transcript.user' && ev.text) {
			this.pushMessage('user', ev.text);
			if (this.phase === 'LISTENING') this.phase = 'THINKING';
		} else if (ev.type === 'transcript.agent' && ev.text) {
			const parsed = parseAgentResponse(ev.text);
			this.pushMessage('agent', ev.text, ev.citations, undefined, parsed);
			if (!this.hasLiveTTSAudio()) {
				this.enterRespondingWindow(1600);
			}
			cacheStepsOffline(parsed, ev.citations);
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

	private pushMessage(role: 'user' | 'agent' | 'system', text: string, citations?: Citation[], imagePreview?: string, parsed?: ParsedAgentTurn): void {
		const timestamp = new Date().toLocaleTimeString('en-IN', { hour12: false, hour: '2-digit', minute: '2-digit' });
		this.messages = [
			...this.messages,
			{
				id: crypto.randomUUID(),
				role,
				text,
				parsed,
				timestamp,
				citations,
				imagePreview,
				latencyMs: role === 'agent' ? this.rttMs || 46 : undefined,
				pineconeMs: role === 'agent' ? this.pineconeMs || 1 : undefined
			}
		];
	}
}

export const fieldSession = new FieldSessionStore();
