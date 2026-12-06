<script lang="ts">
	import { Camera, Keyboard, Mic, MicOff, Send, Square, X, Zap } from 'lucide-svelte';
	import { getUIStrings } from '$lib/stores/i18n';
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
		textComposerOpen = false;
	}

	const t = $derived(getUIStrings(fieldSession.language));
	const isListening = $derived(fieldSession.organismState === 'listening');
	const isResponding = $derived(fieldSession.organismState === 'responding');
	const isInterrupted = $derived(fieldSession.organismState === 'interrupted');
	const isActive = $derived(isListening || isResponding || isInterrupted);
</script>

<footer class="relative z-20 shrink-0 px-4 pt-1 pb-6 sm:px-6 sm:pb-8">
	<div class="mx-auto max-w-md space-y-3">
		{#if textComposerOpen}
			<form
				onsubmit={submitText}
				class="flex items-center gap-2 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface)]/90 p-1.5 pl-4 shadow-lg backdrop-blur-xl"
			>
				<input
					type="text"
					bind:value={draftText}
					placeholder={t.askPlaceholder}
					class="h-9 min-w-0 flex-1 bg-transparent text-[14.5px] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
				/>
				<button
					type="button"
					onclick={onOpenPresets}
					aria-label="Open preset scenarios"
					class="tk-btn flex h-9 items-center gap-1 rounded-full bg-[var(--surface-alt)] px-3 text-[12.5px] font-medium text-[var(--ink)]"
				>
					<Zap size={13} strokeWidth={1.8} class="text-[var(--accent)]" />
					<span>{t.promptsBtn}</span>
				</button>
				<button
					type="submit"
					aria-label="Send query"
					class="tk-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]"
				>
					<Send size={15} strokeWidth={1.9} />
				</button>
			</form>
		{/if}

		<!-- Reference-Inspired Concentric Halo Microphone Dock -->
		<div class="flex items-center justify-center gap-5">
			{#if fieldSession.liveActive}
				<button
					type="button"
					onclick={() => void fieldSession.stopSession()}
					aria-label="End voice session"
					class="tk-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--danger)]/35 bg-[var(--danger-tint)] text-[var(--danger)] backdrop-blur-md"
				>
					<Square size={15} strokeWidth={2} />
				</button>
			{/if}

			<button
				type="button"
				onclick={onOpenCamera}
				aria-label="Camera photo or live video"
				class="tk-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface)]/70 text-[var(--muted)] backdrop-blur-md hover:text-[var(--ink)]"
			>
				<Camera size={18} strokeWidth={1.75} />
			</button>

			<!-- Primary Concentric Halo Microphone Button -->
			<div class="relative flex h-[86px] w-[86px] items-center justify-center">
				<!-- Soft Ambient Outer Glow -->
				<span
					class="pointer-events-none absolute inset-0 rounded-full transition-all duration-500"
					style={`background: radial-gradient(circle, ${
						isInterrupted ? 'rgba(217, 166, 90, 0.28)' : 'rgba(75, 190, 208, 0.24)'
					} 0%, transparent 72%); transform: scale(${isActive ? 1.22 : 1.0});`}
				></span>

				<!-- Translucent Concentric Halo Ring -->
				<span
					class="pointer-events-none absolute inset-0 rounded-full transition-all duration-300"
					style={`border: 1px solid ${
						isInterrupted
							? 'rgba(217, 166, 90, 0.45)'
							: isActive
								? 'rgba(145, 217, 242, 0.48)'
								: 'rgba(145, 217, 242, 0.22)'
					}; background-color: ${
						isInterrupted ? 'rgba(217, 166, 90, 0.08)' : 'rgba(75, 190, 208, 0.07)'
					}; transform: scale(${isActive ? 1.05 : 1.0});`}
				></span>

				<!-- Inner Glowing Circular Orb -->
				<button
					type="button"
					onclick={() => (isResponding ? fieldSession.interruptVoice() : void fieldSession.toggleLiveSession())}
					aria-label={
						isResponding
							? 'Interrupt voice response'
							: fieldSession.liveActive
								? fieldSession.muted
									? 'Unmute microphone'
									: 'Mute microphone'
								: 'Start voice session'
					}
					class="tk-btn relative flex h-[58px] w-[58px] items-center justify-center rounded-full shadow-lg transition-all duration-300"
					style={`background: ${
						isInterrupted
							? 'linear-gradient(145deg, #E5B96F, var(--warn))'
							: fieldSession.muted
								? 'var(--surface-alt)'
								: 'linear-gradient(145deg, var(--accent-ice), var(--accent))'
					}; color: ${
						fieldSession.muted ? 'var(--muted)' : 'var(--accent-ink)'
					}; box-shadow: 0 6px 24px -4px ${
						isInterrupted ? 'rgba(217, 166, 90, 0.45)' : 'rgba(75, 190, 208, 0.42)'
					};`}
				>
					{#if fieldSession.muted}
						<MicOff size={21} strokeWidth={1.9} />
					{:else}
						<Mic size={21} strokeWidth={1.9} />
					{/if}
				</button>
			</div>

			<!-- Right Secondary Trigger: Keyboard & Scenarios -->
			<button
				type="button"
				onclick={() => (textComposerOpen = !textComposerOpen)}
				aria-label="Toggle text input and scenarios"
				class={`tk-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full border backdrop-blur-md ${
					textComposerOpen
						? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent-ice)]'
						: 'border-[var(--hairline)] bg-[var(--surface)]/70 text-[var(--muted)] hover:text-[var(--ink)]'
				}`}
			>
				{#if textComposerOpen}
					<X size={18} strokeWidth={1.8} />
				{:else}
					<Keyboard size={18} strokeWidth={1.75} />
				{/if}
			</button>
		</div>
	</div>
</footer>
