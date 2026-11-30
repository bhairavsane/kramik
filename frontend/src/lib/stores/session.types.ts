import type { Citation } from '$lib/audio/ws-client';
import type { ParsedAgentTurn } from './response-parser';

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
	streaming?: boolean;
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
export type OrganismState = 'dormant' | 'listening' | 'thinking' | 'responding' | 'interrupted';
export type ThemeMode = 'dark' | 'light';

export const PHASE_TO_ORGANISM: Record<ConsolePhase, OrganismState> = {
	IDLE: 'dormant',
	PAUSED: 'dormant',
	LISTENING: 'listening',
	THINKING: 'thinking',
	SPEAKING: 'responding',
	BARGE_IN: 'interrupted'
};

export interface SiteOption {
	id: string;
	label: string;
}

export const PLANT_SITES: SiteOption[] = [
	{ id: 'plant-pune-02', label: 'Pune Plant 02' },
	{ id: 'plant-blr-04', label: 'Bengaluru Plant 04' },
	{ id: 'plant-chn-09', label: 'Chennai Plant 09' }
];

export function cacheStepsOffline(parsed: ParsedAgentTurn, citations?: Citation[]): void {
	if (typeof localStorage === 'undefined') return;
	try {
		localStorage.setItem('kramik_cached_repair', JSON.stringify({ parsed, citations, savedAt: Date.now() }));
	} catch {
		// Ignore quota errors
	}
}
