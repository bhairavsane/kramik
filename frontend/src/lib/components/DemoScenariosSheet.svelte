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
	<div class="fixed inset-0 z-40 flex items-end justify-center bg-[var(--dim)] backdrop-blur-xs sm:items-center sm:p-4" role="dialog" aria-label="Quick Diagnostics">
		<div class="tk-surface max-h-[82vh] w-full max-w-md overflow-y-auto rounded-t-3xl p-5 shadow-2xl sm:rounded-3xl">
			<div class="mb-4 flex items-start justify-between gap-3">
				<div class="min-w-0">
					<h3 class="text-[17px] font-medium text-[var(--ink)]">Field scenarios</h3>
					<p class="text-[13.5px] text-[var(--muted)]">Choose a diagnostic prompt or type a custom query</p>
				</div>
				<button type="button" onclick={onClose} aria-label="Close quick checks" class="tk-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface-alt)] text-[var(--ink)]">
					<X size={16} strokeWidth={1.8} />
				</button>
			</div>

			<form onsubmit={submitCustom} class="mb-4 flex items-center gap-2 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-alt)] p-1 pl-4">
				<input
					type="text"
					bind:value={customPrompt}
					placeholder="Ask in Hinglish or fault code..."
					class="h-9 flex-1 bg-transparent text-[14.5px] text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
				/>
				<button
					type="submit"
					class="tk-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]"
					aria-label="Send query"
				>
					<Send size={15} strokeWidth={1.8} />
				</button>
			</form>

			<div class="space-y-1.5">
				{#each allScenarios as item}
					<button
						type="button"
						onclick={() => {
							onSelectCard(item);
							onClose();
						}}
						class="tk-btn flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-alt)]/55 px-4 py-3 text-left hover:border-[var(--hairline-strong)] hover:bg-[var(--surface-alt)]"
					>
						<div class="min-w-0 flex-1">
							<div class="text-[14.5px] font-medium text-[var(--ink)]">{item.title}</div>
							<div class="truncate text-[13px] text-[var(--muted)]">{item.subtitle}</div>
						</div>
						<ArrowUpRight size={15} strokeWidth={1.8} class="shrink-0 text-[var(--muted)]" />
					</button>
				{/each}
			</div>
		</div>
	</div>
{/if}
