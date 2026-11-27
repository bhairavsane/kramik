<script lang="ts">
	import { Play, Send, X } from 'lucide-svelte';
	import { FIELD_SCENARIOS, type FieldScenario } from '$lib/stores/scenarios';

	interface Props {
		open: boolean;
		onClose: () => void;
		onTriggerScenario: (s: FieldScenario) => void;
		onSendText: (text: string) => void;
	}
	let { open, onClose, onTriggerScenario, onSendText }: Props = $props();

	let customPrompt = $state('');

	function submitCustom(e: SubmitEvent): void {
		e.preventDefault();
		if (!customPrompt.trim()) return;
		onSendText(customPrompt);
		customPrompt = '';
		onClose();
	}
</script>

{#if open}
	<div class="fixed inset-0 z-40 flex items-end justify-center bg-black/70 sm:items-center" role="dialog" aria-label="Field Scenario Simulator">
		<div class="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-[6px] border border-[#364663] bg-[#121721] p-4 sm:rounded-[4px]">
			<div class="mb-3 flex items-center justify-between border-b border-[#242E3F] pb-2.5">
				<div>
					<div class="font-mono-tech text-[10px] text-[#FFB020]">HANDS-FREE EVALUATOR SIMULATOR</div>
					<h3 class="font-display text-sm font-bold text-[#F1F5F9]">1-TAP HINGLISH & FAULT-PHOTO SCENARIOS</h3>
				</div>
				<button type="button" onclick={onClose} class="rounded-[4px] border border-[#242E3F] p-2 text-[#94A3B8] hover:text-white">
					<X size={18} strokeWidth={1.75} />
				</button>
			</div>

			<form onsubmit={submitCustom} class="mb-4 flex gap-2">
				<input
					type="text"
					bind:value={customPrompt}
					placeholder="Type Hinglish or English query (e.g. PVS-100 E04 fault)..."
					class="flex-1 rounded-[4px] border border-[#242E3F] bg-[#080A0F] px-3 py-2.5 text-sm text-[#F1F5F9] focus:border-[#00E5C3] focus:outline-none"
				/>
				<button
					type="submit"
					class="font-display flex items-center gap-1.5 rounded-[4px] bg-[#00E5C3] px-4 text-xs font-bold text-[#051B16]"
				>
					<Send size={15} strokeWidth={1.75} />
					SEND
				</button>
			</form>

			<div class="space-y-2">
				{#each FIELD_SCENARIOS as sc}
					<button
						type="button"
						onclick={() => {
							onTriggerScenario(sc);
							onClose();
						}}
						class="flex w-full items-center justify-between gap-3 rounded-[4px] border border-[#242E3F] bg-[#19202E] p-3 text-left transition-colors hover:border-[#00E5C3]"
					>
						<div class="min-w-0 flex-1">
							<div class="font-mono-tech text-[10px] text-[#00E5C3]">{sc.badge} · {sc.equipment}</div>
							<div class="text-sm font-semibold text-[#F1F5F9]">{sc.title}</div>
							<div class="truncate text-xs text-[#94A3B8]">"{sc.hinglishPrompt}"</div>
						</div>
						<Play size={16} strokeWidth={1.75} class="shrink-0 text-[#00E5C3]" />
					</button>
				{/each}
			</div>
		</div>
	</div>
{/if}
