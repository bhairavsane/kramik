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
	<div class="fixed inset-0 z-40 flex items-end justify-center bg-[var(--dim)] sm:items-center sm:p-4" role="dialog" aria-label="Quick Diagnostics">
		<div class="tk-surface max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl p-5 sm:rounded-2xl">
			<div class="mb-3.5 flex items-start justify-between gap-3">
				<div class="min-w-0">
					<h3 class="text-[18px] font-medium text-[var(--ink)]">Run a quick check</h3>
					<p class="text-[14px] text-[var(--muted)]">Send a text query in noisy halls or trigger a field scenario</p>
				</div>
				<button type="button" onclick={onClose} aria-label="Close quick checks" class="tk-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface-alt)] text-[var(--ink)]">
					<X size={18} strokeWidth={1.8} />
				</button>
			</div>

			<form onsubmit={submitCustom} class="mb-4 flex gap-2">
				<input
					type="text"
					bind:value={customPrompt}
					placeholder="Ask in Hinglish or enter fault code..."
					class="h-12 flex-1 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface-alt)] px-4 text-[16px] text-[var(--ink)] placeholder:text-[var(--muted)]"
				/>
				<button
					type="submit"
					class="tk-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-ink)]"
					aria-label="Send query"
				>
					<Send size={17} strokeWidth={1.8} />
				</button>
			</form>

			<div class="divide-y divide-[var(--hairline)] overflow-hidden rounded-xl border border-[var(--hairline)]">
				{#each allScenarios as item}
					<button
						type="button"
						onclick={() => {
							onSelectCard(item);
							onClose();
						}}
						class="tk-btn flex w-full items-center justify-between gap-3 bg-[var(--surface)] px-4 py-3 text-left hover:bg-[var(--surface-alt)]"
					>
						<div class="min-w-0 flex-1">
							<div class="text-[15px] font-medium text-[var(--ink)]">{item.title}</div>
							<div class="truncate text-[14px] text-[var(--muted)]">{item.subtitle}</div>
						</div>
						<ArrowUpRight size={16} strokeWidth={1.8} class="shrink-0 text-[var(--muted)]" />
					</button>
				{/each}
			</div>
		</div>
	</div>
{/if}
