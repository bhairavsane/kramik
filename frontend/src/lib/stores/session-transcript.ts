import type { Citation } from '$lib/audio/ws-client';
import { parseAgentResponse, type ParsedAgentTurn } from './response-parser';
import type { TranscriptMessage } from './session.types';

export interface StreamUpsertOptions {
	role: 'user' | 'agent';
	text: string;
	isFinal: boolean;
	citations?: Citation[];
	rttMs: number;
	pineconeMs: number;
}

export function createMessage(
	role: 'user' | 'agent' | 'system',
	text: string,
	opts?: {
		citations?: Citation[];
		imagePreview?: string;
		parsed?: ParsedAgentTurn;
		rttMs?: number;
		pineconeMs?: number;
		streaming?: boolean;
	}
): TranscriptMessage {
	const timestamp = new Date().toLocaleTimeString('en-IN', { hour12: false, hour: '2-digit', minute: '2-digit' });
	return {
		id: crypto.randomUUID(),
		role,
		text,
		parsed: opts?.parsed,
		timestamp,
		citations: opts?.citations,
		imagePreview: opts?.imagePreview,
		latencyMs: role === 'agent' ? opts?.rttMs || undefined : undefined,
		pineconeMs: role === 'agent' ? opts?.pineconeMs || undefined : undefined,
		streaming: opts?.streaming
	};
}

export function upsertStreamingMessage(messages: TranscriptMessage[], opts: StreamUpsertOptions): TranscriptMessage[] {
	const last = messages[messages.length - 1];
	if (last && last.role === opts.role && last.streaming) {
		const nextText = opts.text ? last.text + opts.text : last.text;
		const citations = opts.citations ?? last.citations;
		const parsed = opts.role === 'agent' ? parseAgentResponse(nextText) : undefined;
		return [
			...messages.slice(0, -1),
			{
				...last,
				text: nextText,
				parsed,
				citations,
				latencyMs: opts.role === 'agent' ? opts.rttMs || last.latencyMs : undefined,
				pineconeMs: opts.role === 'agent' ? opts.pineconeMs || last.pineconeMs : undefined,
				streaming: !opts.isFinal
			}
		];
	}
	if (!opts.text) return messages;
	return [
		...messages,
		createMessage(opts.role, opts.text, {
			citations: opts.citations,
			parsed: opts.role === 'agent' ? parseAgentResponse(opts.text) : undefined,
			rttMs: opts.rttMs,
			pineconeMs: opts.pineconeMs,
			streaming: !opts.isFinal
		})
	];
}

export function finalizeStreamingMessage(
	messages: TranscriptMessage[],
	role: 'user' | 'agent',
	citations?: Citation[]
): TranscriptMessage[] {
	const last = messages[messages.length - 1];
	if (!last || last.role !== role || !last.streaming) return messages;
	return [...messages.slice(0, -1), { ...last, streaming: false, citations: citations ?? last.citations }];
}

export function attachCitationsToActiveAgent(
	messages: TranscriptMessage[],
	citations: Citation[]
): { updated: TranscriptMessage[]; attached: boolean } {
	const last = messages[messages.length - 1];
	if (!last || last.role !== 'agent' || !last.streaming) {
		return { updated: messages, attached: false };
	}
	return { updated: [...messages.slice(0, -1), { ...last, citations }], attached: true };
}
