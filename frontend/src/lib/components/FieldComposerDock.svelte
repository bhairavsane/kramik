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

<footer class="apple-chrome shrink-0 border-t border-[var(--hairline)] px-3.5 pt-2.5 pb-4 sm:px-6">
	<div class="mx-auto max-w-2xl space-y-2.5">
		{#if textComposerOpen}
			<form onsubmit={submitText} class="flex items-center gap-2">
				<input
					type="text"
					bind:value={draftText}
					placeholder="Ask in Hinglish or enter fault code..."
					class="flex-1 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface)] px-4 py-2.5 text-[15px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--gemini-blue)] focus:outline-none"
				/>
				<button
					type="button"
					onclick={onOpenPresets}
					class="apple-ease flex h-10 items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface-pill)] px-3 text-[13px] font-medium text-[var(--ink)]"
				>
					<Sparkles size={14} strokeWidth={1.8} class="text-[var(--gemini-blue)]" />
					<span>Presets</span>
				</button>
				<button
					type="submit"
					aria-label="Send query"
					class="apple-ease flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--gemini-blue)] text-white"
				>
					<Send size={16} strokeWidth={1.8} />
				</button>
			</form>
		{/if}

		<div class="flex items-center justify-between gap-3">
			<button
				type="button"
				onclick={onOpenCamera}
				aria-label="Snap equipment photo"
				class="apple-ease flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface-pill)] text-[var(--ink)] active:scale-95"
			>
				<Camera size={22} strokeWidth={1.8} />
			</button>

			{#if !fieldSession.liveActive}
				<button
					type="button"
					onclick={() => void fieldSession.toggleLiveSession()}
					class="apple-ease flex h-16 flex-1 items-center justify-center gap-3 rounded-full px-5 text-[16px] font-semibold text-white shadow-lg active:scale-[0.98]"
					style="background: linear-gradient(135deg, #4285F4 0%, #00A896 55%, #5E5CE6 100%);"
				>
					<Mic size={20} strokeWidth={2} />
					<span>Tap to Speak</span>
				</button>
			{:else}
				<div class="apple-surface flex h-16 flex-1 items-center justify-between gap-2 rounded-full px-3 shadow-lg">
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
								class="rounded-full bg-[var(--amber-tint)] px-3 py-1.5 text-[13px] font-semibold text-[var(--apple-amber)]"
							>
								Interrupt
							</button>
						{/if}
						<button
							type="button"
							onclick={() => void fieldSession.toggleLiveSession()}
							aria-label={fieldSession.muted ? 'Resume mic' : 'Pause mic'}
							class="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink)]"
						>
							<Pause size={16} strokeWidth={1.8} />
						</button>
						<button
							type="button"
							onclick={() => void fieldSession.stopSession()}
							aria-label="End live voice session"
							class="flex h-10 items-center gap-1 rounded-full bg-[var(--red-tint)] px-3.5 text-[13px] font-semibold text-[var(--apple-red)]"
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
				aria-label="Toggle keyboard and quick scenarios"
				class={`apple-ease flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border active:scale-95 ${
					textComposerOpen
						? 'border-[var(--gemini-blue)] bg-[var(--gemini-blue)]/15 text-[var(--gemini-blue)]'
						: 'border-[var(--hairline)] bg-[var(--surface-pill)] text-[var(--ink)]'
				}`}
			>
				<Keyboard size={21} strokeWidth={1.8} />
			</button>
		</div>
	</div>
</footer>
