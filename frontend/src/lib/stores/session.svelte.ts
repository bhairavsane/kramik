import { AudioEngine } from '$lib/audio/audio-engine';
import { KramikWSClient, type Citation, type ServerEvent } from '$lib/audio/ws-client';
import { parseAgentResponse, type ParsedAgentTurn } from './response-parser';

export interface TranscriptMessage {
	id: string;
	role: 'user' | 'agent' | 'system';
	text: string;
	parsed?: ParsedAgentTurn;
	timestamp: string;
	citations?: Citation[];
	imagePreview?: string;
	latencyMs?: number;
	pineconeMs?: number;
}

export interface PendingGateAction {
	action_id: string;
	system: string;
	operation: string;
	summary: string;
	payload: Record<string, unknown>;
	expires_in_sec: number;
}

export type ConsolePhase = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'PAUSED' | 'BARGE_IN';
export type ThemeMode = 'dark' | 'light';

export interface SiteOption {
	id: string;
	label: string;
}

export const PLANT_SITES: SiteOption[] = [
	{ id: 'plant-pune-02', label: 'Pune Plant 02' },
	{ id: 'plant-blr-04', label: 'Bengaluru Plant 04' },
	{ id: 'plant-chn-09', label: 'Chennai Plant 09' }
];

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
	audioLevel = $state(0);
	messages = $state<TranscriptMessage[]>([]);
	pendingGate = $state<PendingGateAction | null>(null);
	lastError = $state<string | null>(null);

	private ws: KramikWSClient | null = null;
	private audio: AudioEngine | null = null;
	private speakingTimer: ReturnType<typeof setTimeout> | null = null;

	getAnalyser(): AnalyserNode | null {
		return this.audio?.getAnalyser() ?? null;
	}

	initTheme(): void {
		if (typeof document === 'undefined') return;
		const saved = localStorage.getItem('kramik_theme');
		const next: ThemeMode = saved === 'light' ? 'light' : 'dark';
		this.applyTheme(next);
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
				onBargeIn: () => this.triggerBargeIn(),
				onNoiseFloor: (db) => {
					this.audioLevel = Math.max(0, Math.min(1, (db + 55) / 45));
				}
			});
		}
		try {
			await this.audio.startCapture();
			this.liveActive = true;
			this.muted = false;
			this.phase = 'LISTENING';
		} catch (err) {
			this.lastError = err instanceof Error ? err.message : 'Microphone unavailable — type or tap a quick check below';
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
		}, 700);
	}

	private handleAudioDown(pcm: Uint8Array): void {
		this.audio?.playPCM24k(pcm);
		this.phase = 'SPEAKING';
		if (this.speakingTimer) clearTimeout(this.speakingTimer);
		this.speakingTimer = setTimeout(() => {
			if (this.liveActive) this.phase = this.muted ? 'PAUSED' : 'LISTENING';
			else this.phase = 'IDLE';
		}, 600);
	}

	private handleServerEvent(ev: ServerEvent): void {
		if (typeof ev.rtt_ms === 'number' && ev.rtt_ms > 0) this.rttMs = ev.rtt_ms;
		if (typeof ev.pinecone_ms === 'number' && ev.pinecone_ms >= 0) this.pineconeMs = ev.pinecone_ms;

		if (ev.type === 'audio.interrupt') {
			this.audio?.flushPlayback();
			this.triggerBargeIn();
		} else if (ev.type === 'transcript.user' && ev.text) {
			this.pushMessage('user', ev.text);
		} else if (ev.type === 'transcript.agent' && ev.text) {
			const parsed = parseAgentResponse(ev.text);
			this.pushMessage('agent', ev.text, ev.citations, undefined, parsed);
			this.phase = this.liveActive ? (this.muted ? 'PAUSED' : 'LISTENING') : 'IDLE';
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

	private pushMessage(
		role: 'user' | 'agent' | 'system',
		text: string,
		citations?: Citation[],
		imagePreview?: string,
		parsed?: ParsedAgentTurn
	): void {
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

function cacheStepsOffline(parsed: ParsedAgentTurn, citations?: Citation[]): void {
	if (typeof localStorage === 'undefined') return;
	try {
		localStorage.setItem('kramik_cached_repair', JSON.stringify({ parsed, citations, savedAt: Date.now() }));
	} catch {
		// Ignore quota errors
	}
}

export const fieldSession = new FieldSessionStore();
