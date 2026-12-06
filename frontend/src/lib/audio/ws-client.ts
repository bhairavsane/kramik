export interface Citation {
	doc_id: string;
	manual_title: string;
	page_number: number;
	section: string;
	safety_level: string;
	excerpt: string;
	score: number;
}

export interface ServerEvent {
	type: string;
	turn_id?: number;
	rtt_ms?: number;
	pinecone_ms?: number;
	noise_db?: number;
	text?: string;
	final?: boolean;
	citations?: Citation[];
	action_id?: string;
	system?: string;
	operation?: string;
	summary?: string;
	payload?: Record<string, unknown>;
	expires_in_sec?: number;
	status?: string;
	reference_id?: string;
	details?: Record<string, unknown>;
	mode?: string;
}

export interface WSHandlers {
	onOpen: () => void;
	onClose: () => void;
	onEvent: (ev: ServerEvent) => void;
	onAudio24k: (pcm: Uint8Array, turnId: number) => void;
}

export function resolveBackendURL(): string {
	if (typeof window === 'undefined') return '';
	const envURL = import.meta.env.VITE_BACKEND_URL;
	if (typeof envURL === 'string' && envURL.length > 0) {
		return envURL.replace(/\/$/, '');
	}
	return '';
}

export class KramikWSClient {
	private ws: WebSocket | null = null;
	private handlers: WSHandlers;
	private manualClose = false;
	private reconnectAttempts = 0;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private lastTenantId = 'plant-pune-02';
	private lastTechId = 'TECH-104';

	constructor(handlers: WSHandlers) {
		this.handlers = handlers;
	}

	connect(tenantId: string, technicianId: string): void {
		this.manualClose = false;
		this.lastTenantId = tenantId;
		this.lastTechId = technicianId;
		if (this.reconnectTimer) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		this.openSocket();
	}

	private openSocket(): void {
		const base = resolveBackendURL();
		let wsURL: string;
		if (base) {
			wsURL = base.replace(/^http/, 'ws') + '/ws/live';
		} else {
			const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
			wsURL = `${proto}//${window.location.host}/ws/live`;
		}

		this.ws = new WebSocket(wsURL);
		this.ws.binaryType = 'arraybuffer';

		this.ws.onopen = () => {
			this.reconnectAttempts = 0;
			this.sendJSON({
				type: 'session.init',
				tenant_id: this.lastTenantId,
				technician_id: this.lastTechId,
				language_hint: 'hinglish'
			});
			this.handlers.onOpen();
		};

		this.ws.onclose = () => {
			this.handlers.onClose();
			if (!this.manualClose && this.reconnectAttempts < 8) {
				const delay = Math.min(5000, 600 * Math.pow(1.8, this.reconnectAttempts));
				this.reconnectAttempts += 1;
				this.reconnectTimer = setTimeout(() => this.openSocket(), delay);
			}
		};

		this.ws.onmessage = (msg: MessageEvent<ArrayBuffer | string>) => {
			if (msg.data instanceof ArrayBuffer) {
				const bytes = new Uint8Array(msg.data);
				if (bytes.length > 5 && bytes[0] === 0x02) {
					const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
					const turnId = view.getUint32(1, false);
					this.handlers.onAudio24k(bytes.subarray(5), turnId);
				}
				return;
			}
			try {
				const parsed = JSON.parse(msg.data) as ServerEvent;
				this.handlers.onEvent(parsed);
			} catch {
				// Ignore malformed JSON frames
			}
		};
	}

	sendAudio16k(pcm: Uint8Array): void {
		if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
		const frame = new Uint8Array(pcm.byteLength + 1);
		frame[0] = 0x01;
		frame.set(pcm, 1);
		this.ws.send(frame);
	}

	sendTextTurn(text: string): void {
		this.sendJSON({ type: 'text.turn', text });
	}

	sendVisionFrame(dataBase64: string, caption: string): void {
		this.sendJSON({
			type: 'vision.frame',
			mime_type: 'image/jpeg',
			data_base64: dataBase64,
			caption
		});
	}

	sendActionDecision(actionId: string, decision: 'CONFIRMED' | 'ABORTED'): void {
		this.sendJSON({ type: 'action.decision', action_id: actionId, decision });
	}

	sendSpeechActivity(): void {
		this.sendJSON({ type: 'vad.speech' });
	}

	sendNoiseFloor(noiseDb: number): void {
		this.sendJSON({ type: 'telemetry.noise', noise_db: noiseDb });
	}

	private sendJSON(payload: Record<string, unknown>): void {
		if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
		this.ws.send(JSON.stringify(payload));
	}

	close(): void {
		this.manualClose = true;
		if (this.reconnectTimer) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		if (this.ws) {
			this.ws.close();
			this.ws = null;
		}
	}
}
