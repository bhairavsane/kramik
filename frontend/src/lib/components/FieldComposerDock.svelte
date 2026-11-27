<script lang="ts">
	import { Camera, Keyboard, Mic, Pause, Send, Sparkles, Square } from 'lucide-svelte';
	import GeminiVoiceOrb from './GeminiVoiceOrb.svelte';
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
</script>

<footer class="shrink-0 border-t border-[var(--hairline)] bg-[var(--bg)] px-4 pt-3 pb-4 sm:px-6">
	<div class="mx-auto max-w-2xl space-y-2.5">
		{#if textComposerOpen}
			<form onsubmit={submitText} class="flex items-center gap-2">
				<input
					type="text"
					bind:value={draftText}
					placeholder="Ask in Hinglish or fault code..."
					class="h-12 min-w-0 flex-1 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface)] px-3.5 text-[16px] text-[var(--ink)] placeholder:text-[var(--muted)]"
				/>
				<button
					type="button"
					onclick={onOpenPresets}
					class="tk-btn flex h-12 items-center gap-1.5 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface)] px-3.5 text-[14px] font-medium text-[var(--ink)]"
				>
					<Sparkles size={15} strokeWidth={1.8} class="text-[var(--accent)]" />
					<span>Presets</span>
				</button>
				<button
					type="submit"
					aria-label="Send query"
					class="tk-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-ink)]"
				>
					<Send size={17} strokeWidth={1.8} />
				</button>
			</form>
		{/if}

		<div class="flex items-center justify-between gap-2.5">
			<button
				type="button"
				onclick={onOpenCamera}
				aria-label="Snap equipment"
				class="tk-btn flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface)] text-[var(--ink)]"
			>
				<Camera size={21} strokeWidth={1.8} />
			</button>

			{#if !fieldSession.liveActive}
				<button
					type="button"
					onclick={() => void fieldSession.toggleLiveSession()}
					class="tk-btn flex h-14 flex-1 items-center justify-center gap-2.5 rounded-xl bg-[var(--accent)] px-5 text-[16px] font-medium text-[var(--accent-ink)]"
				>
					<Mic size={19} strokeWidth={2} />
					<span>Start voice check</span>
				</button>
			{:else}
				<div class="tk-surface flex h-14 flex-1 items-center justify-between gap-2 rounded-xl px-3">
					<div class="flex items-center gap-2.5 pl-1">
						<GeminiVoiceOrb analyser={fieldSession.getAnalyser()} phase={fieldSession.phase} compact={true} />
						<span class="text-[14px] font-medium text-[var(--ink)]">
							{fieldSession.muted ? 'Paused' : fieldSession.phase === 'SPEAKING' ? 'Speaking' : 'Listening'}
						</span>
					</div>

					<div class="flex items-center gap-1.5">
						{#if fieldSession.phase === 'SPEAKING'}
							<button
								type="button"
								onclick={() => fieldSession.interruptVoice()}
								class="tk-btn rounded-lg bg-[var(--warn-tint)] px-3 py-2 text-[13px] font-medium text-[var(--warn)]"
							>
								Interrupt
							</button>
						{/if}
						<button
							type="button"
							onclick={() => void fieldSession.toggleLiveSession()}
							aria-label={fieldSession.muted ? 'Resume voice' : 'Pause voice'}
							class="tk-btn flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--hairline)] bg-[var(--surface-alt)] text-[var(--ink)]"
						>
							<Pause size={16} strokeWidth={1.8} />
						</button>
						<button
							type="button"
							onclick={() => void fieldSession.stopSession()}
							aria-label="End voice session"
							class="tk-btn flex h-11 items-center gap-1 rounded-lg bg-[var(--danger-tint)] px-3 text-[13px] font-medium text-[var(--danger)]"
						>
							<Square size={13} strokeWidth={2} />
							<span>End</span>
						</button>
					</div>
				</div>
			{/if}

			<button
				type="button"
				onclick={() => (textComposerOpen = !textComposerOpen)}
				aria-label="Toggle text input"
				class={`tk-btn flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl border ${
					textComposerOpen
						? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
						: 'border-[var(--hairline-strong)] bg-[var(--surface)] text-[var(--ink)]'
				}`}
			>
				<Keyboard size={20} strokeWidth={1.8} />
			</button>
		</div>
	</div>
</footer>
