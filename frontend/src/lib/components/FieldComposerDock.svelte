<script lang="ts">
	import { Camera, Keyboard, Mic, MicOff, Pause, Play, Send, Sparkles, Square } from 'lucide-svelte';
	import { fieldSession } from '$lib/stores/session.svelte';

	interface Props {
		onOpenCamera: () => void;
		onOpenPresets: () => void;
	}
	let { onOpenCamera, onOpenPresets }: Props = $props();

	let textComposerOpen = $state(false);
	let draftText = $state('');

	function submitText(e: SubmitEvent): void {
		e.preventDefault();
		if (!draftText.trim()) return;
		fieldSession.sendTextPrompt(draftText);
		draftText = '';
	}

	const isListening = $derived(fieldSession.organismState === 'listening');
	const isResponding = $derived(fieldSession.organismState === 'responding');
	const isInterrupted = $derived(fieldSession.organismState === 'interrupted');
</script>

<footer class="shrink-0 border-t border-[var(--hairline)] bg-[var(--bg)] px-4 pt-2 pb-4 sm:px-6">
	<div class="mx-auto max-w-xl space-y-2">
		<!-- Live Sub-Second Latency & Barge-In Telemetry Strip -->
		<div class="flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] text-[var(--muted)]">
			<span class="rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2.5 py-0.5">
				RTT <strong class="text-[var(--ink)]">{fieldSession.rttMs ? `${fieldSession.rttMs}ms` : '<850ms'}</strong>
			</span>
			<span class="rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2.5 py-0.5">
				PINECONE <strong class="text-[var(--ink)]">{fieldSession.pineconeMs ? `${fieldSession.pineconeMs}ms` : '<50ms'}</strong>
			</span>
			{#if isInterrupted}
				<span class="rounded-full border border-[var(--warn)] bg-[var(--warn-tint)] px-2.5 py-0.5 font-medium text-[var(--warn)]">
					BARGE-IN (&lt;80ms)
				</span>
			{:else}
				<span class="rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2.5 py-0.5">
					VAD 180–3400Hz · HINGLISH / TANGLISH
				</span>
			{/if}
		</div>
		{#if textComposerOpen}
			<form onsubmit={submitText} class="flex items-center gap-2">
				<input
					type="text"
					bind:value={draftText}
					placeholder="Ask in Hinglish or fault code..."
					class="h-11 min-w-0 flex-1 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface)] px-4 text-[15px] text-[var(--ink)] placeholder:text-[var(--muted)]"
				/>
				<button
					type="button"
					onclick={onOpenPresets}
					class="tk-btn flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--ink)]"
				>
					<Sparkles size={14} strokeWidth={1.8} class="text-[var(--accent-ice)]" />
					<span>Presets</span>
				</button>
				<button
					type="submit"
					aria-label="Send query"
					class="tk-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]"
				>
					<Send size={16} strokeWidth={1.8} />
				</button>
			</form>
		{/if}

		<!-- Zone 4: Refined Glove-Friendly Circular Dock -->
		<div class="flex items-center justify-center gap-4">
			<button
				type="button"
				onclick={onOpenCamera}
				aria-label="Camera snap"
				class="tk-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]"
			>
				<Camera size={20} strokeWidth={1.75} />
			</button>

			{#if fieldSession.liveActive}
				<button
					type="button"
					onclick={() => (isResponding ? fieldSession.interruptVoice() : void fieldSession.toggleLiveSession())}
					aria-label={isResponding ? 'Interrupt voice' : fieldSession.muted ? 'Resume microphone' : 'Pause microphone'}
					class="tk-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)]"
				>
					{#if fieldSession.muted}
						<Play size={18} strokeWidth={1.8} />
					{:else}
						<Pause size={18} strokeWidth={1.8} />
					{/if}
				</button>
			{/if}

			<!-- Primary Circular Microphone Control with Illuminated Border & Responsive Halo -->
			<div class="relative flex items-center justify-center">
				<span
					class="pointer-events-none absolute -inset-1.5 rounded-full transition-opacity duration-300"
					style={`border: 1px solid ${isInterrupted ? 'var(--warn)' : 'var(--accent)'}; opacity: ${
						isListening || isResponding || isInterrupted ? 0.55 : 0.18
					};`}
				></span>
				<button
					type="button"
					onclick={() => void fieldSession.toggleLiveSession()}
					aria-label={fieldSession.liveActive ? (fieldSession.muted ? 'Unmute microphone' : 'Mute microphone') : 'Start voice session'}
					class="tk-btn relative flex h-[60px] w-[60px] items-center justify-center rounded-full border transition-colors"
					style={`background-color: ${
						isListening || isResponding ? 'var(--accent-tint)' : 'var(--surface)'
					}; border-color: ${
						isInterrupted ? 'var(--warn)' : fieldSession.muted ? 'var(--hairline-strong)' : 'var(--accent)'
					}; color: ${isInterrupted ? 'var(--warn)' : 'var(--accent-ice)'};`}
				>
					{#if fieldSession.muted}
						<MicOff size={22} strokeWidth={1.8} />
					{:else}
						<Mic size={22} strokeWidth={1.8} />
					{/if}
				</button>
			</div>

			{#if fieldSession.liveActive}
				<button
					type="button"
					onclick={() => void fieldSession.stopSession()}
					aria-label="End voice session"
					class="tk-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--danger)]/35 bg-[var(--danger-tint)] text-[var(--danger)]"
				>
					<Square size={16} strokeWidth={1.8} />
				</button>
			{/if}

			<button
				type="button"
				onclick={() => (textComposerOpen = !textComposerOpen)}
				aria-label="Toggle keyboard and quick suggestions"
				class={`tk-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${
					textComposerOpen
						? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent-ice)]'
						: 'border-[var(--hairline)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]'
				}`}
			>
				<Keyboard size={20} strokeWidth={1.75} />
			</button>
		</div>
	</div>
</footer>
