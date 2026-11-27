import { AudioEngine } from '$lib/audio/audio-engine';
import { KramikWSClient, type Citation, type ServerEvent } from '$lib/audio/ws-client';

export interface TranscriptMessage {
	id: string;
	role: 'user' | 'agent' | 'system';
	text: string;
	timestamp: string;
	citations?: Citation[];
	imagePreview?: string;
}

export interface PendingGateAction {
	action_id: string;
	system: string;
	operation: string;
	summary: string;
	payload: Record<string, unknown>;
	expires_in_sec: number;
}

export type ConsolePhase = 'IDLE' | 'LISTENING' | 'SPEAKING' | 'BARGE_IN' | 'MUTED';

export class FieldSessionStore {
	connected = $state(false);
	liveActive = $state(false);
	muted = $state(false);
	phase = $state<ConsolePhase>('IDLE');
	mode = $state('simulator');
	siteId = $state('plant-pune-02');
	techId = $state('TECH-104');
	rttMs = $state(0);
	pineconeMs = $state(0);
	noiseDb = $state(-38);
	messages = $state<TranscriptMessage[]>([]);
	pendingGate = $state<PendingGateAction | null>(null);
	activeCitation = $state<Citation | null>(null);
	lastError = $state<string | null>(null);

	private ws: KramikWSClient | null = null;
	private audio: AudioEngine | null = null;
	private speakingTimer: ReturnType<typeof setTimeout> | null = null;

	getAnalyser(): AnalyserNode | null {
		return this.audio?.getAnalyser() ?? null;
	}

	connectWS(): void {
		if (this.ws && this.connected) return;
		this.ws = new KramikWSClient({
			onOpen: () => {
				this.connected = true;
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
			this.phase = this.muted ? 'MUTED' : 'LISTENING';
			return;
		}
		this.connectWS();
		if (!this.audio) {
			this.audio = new AudioEngine({
				onPCMFrame: (pcm) => this.ws?.sendAudio16k(pcm),
				onBargeIn: () => this.triggerBargeIn(),
				onNoiseFloor: (db) => {
					this.noiseDb = db;
				}
			});
		}
		try {
			await this.audio.startCapture();
			this.liveActive = true;
			this.muted = false;
			this.phase = 'LISTENING';
		} catch (err) {
			this.lastError = err instanceof Error ? err.message : 'Microphone unavailable — use Scenario Simulator below';
		}
	}

	async stopSession(): Promise<void> {
		await this.audio?.stop();
		this.audio = null;
		this.ws?.close();
		this.ws = null;
		this.liveActive = false;
		this.connected = false;
		this.phase = 'IDLE';
	}

	sendTextPrompt(text: string): void {
		const clean = text.trim();
		if (!clean) return;
		this.connectWS();
		setTimeout(() => {
			this.ws?.sendTextTurn(clean);
		}, this.connected ? 0 : 250);
	}

	sendVisionSnapshot(base64JPEG: string, caption: string, previewDataUrl: string): void {
		this.connectWS();
		this.pushMessage('user', `[PHOTO SNAP] ${caption}`, undefined, previewDataUrl);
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
		}, 900);
	}

	private handleAudioDown(pcm: Uint8Array): void {
		this.audio?.playPCM24k(pcm);
		this.phase = 'SPEAKING';
		if (this.speakingTimer) clearTimeout(this.speakingTimer);
		this.speakingTimer = setTimeout(() => {
			if (this.liveActive) this.phase = this.muted ? 'MUTED' : 'LISTENING';
		}, 600);
	}

	private handleServerEvent(ev: ServerEvent): void {
		if (ev.type === 'session.ready' && ev.mode) this.mode = ev.mode;
		if (typeof ev.rtt_ms === 'number' && ev.rtt_ms > 0) this.rttMs = ev.rtt_ms;
		if (typeof ev.pinecone_ms === 'number' && ev.pinecone_ms >= 0) this.pineconeMs = ev.pinecone_ms;
		if (typeof ev.noise_db === 'number' && ev.noise_db !== 0) this.noiseDb = ev.noise_db;

		if (ev.type === 'audio.interrupt') {
			this.audio?.flushPlayback();
			this.triggerBargeIn();
		} else if (ev.type === 'transcript.user' && ev.text) {
			this.pushMessage('user', ev.text);
		} else if (ev.type === 'transcript.agent' && ev.text) {
			this.pushMessage('agent', ev.text, ev.citations);
			if (ev.citations && ev.citations.length > 0) cacheCitationsOffline(ev.citations);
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
			const ref = ev.reference_id ? ` · REF: ${ev.reference_id}` : '';
			this.pushMessage('system', `[${ev.system ?? 'ERP'}] ${ev.status ?? 'DONE'}${ref}`);
		}
	}

	private pushMessage(role: 'user' | 'agent' | 'system', text: string, citations?: Citation[], imagePreview?: string): void {
		const now = new Date().toLocaleTimeString('en-IN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
		this.messages = [...this.messages, { id: crypto.randomUUID(), role, text, timestamp: now, citations, imagePreview }];
	}
}

function cacheCitationsOffline(citations: Citation[]): void {
	if (typeof localStorage === 'undefined') return;
	try {
		localStorage.setItem('kramik_cached_citations', JSON.stringify(citations));
	} catch {
		// Ignore storage quota errors
	}
}

export const fieldSession = new FieldSessionStore();
