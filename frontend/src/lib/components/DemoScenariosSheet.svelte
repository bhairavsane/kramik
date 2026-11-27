<script lang="ts">
	import { ArrowUpRight, Send, X } from 'lucide-svelte';
	import { EXTRA_DEMO_SCENARIOS, QUICK_START_CARDS, type QuickStartCard } from '$lib/stores/scenarios';

	interface Props {
		open: boolean;
		onClose: () => void;
		onSelectCard: (card: QuickStartCard) => void;
		onSendText: (text: string) => void;
	}
	let { open, onClose, onSelectCard, onSendText }: Props = $props();

	let customPrompt = $state('');

	function submitCustom(e: SubmitEvent): void {
		e.preventDefault();
		if (!customPrompt.trim()) return;
		onSendText(customPrompt);
		customPrompt = '';
		onClose();
	}

	const allScenarios = [...QUICK_START_CARDS, ...EXTRA_DEMO_SCENARIOS];
</script>

{#if open}
	<div class="fixed inset-0 z-40 flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-label="Quick Prompts and Keyboard">
		<div class="apple-surface max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 shadow-2xl sm:rounded-3xl">
			<div class="mb-3.5 flex items-center justify-between">
				<div>
					<h3 class="text-[17px] font-semibold text-[var(--ink)]">Ask or Pick a Quick Check</h3>
					<p class="text-[13px] text-[var(--ink-secondary)]">Use silent text in noisy areas or test live workflows</p>
				</div>
				<button type="button" onclick={onClose} class="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)]">
					<X size={18} strokeWidth={1.8} />
				</button>
			</div>

			<form onsubmit={submitCustom} class="mb-4 flex gap-2">
				<input
					type="text"
					bind:value={customPrompt}
					placeholder="Ask in Hinglish or enter fault code..."
					class="flex-1 rounded-full border border-[var(--hairline)] bg-[var(--surface-pill)] px-4 py-2.5 text-[15px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--gemini-blue)] focus:outline-none"
				/>
				<button
					type="submit"
					class="apple-ease flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--gemini-blue)] text-white"
					aria-label="Send message"
				>
					<Send size={17} strokeWidth={1.8} />
				</button>
			</form>

			<div class="space-y-2">
				{#each allScenarios as item}
					<button
						type="button"
						onclick={() => {
							onSelectCard(item);
							onClose();
						}}
						class="apple-ease flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-pill)]/55 px-4 py-3 text-left hover:border-[var(--gemini-blue)]"
					>
						<div class="min-w-0 flex-1">
							<div class="text-[15px] font-medium text-[var(--ink)]">{item.title}</div>
							<div class="truncate text-[13px] text-[var(--ink-secondary)]">{item.subtitle}</div>
						</div>
						<ArrowUpRight size={16} strokeWidth={1.8} class="shrink-0 text-[var(--ink-muted)]" />
					</button>
				{/each}
			</div>
		</div>
	</div>
{/if}
