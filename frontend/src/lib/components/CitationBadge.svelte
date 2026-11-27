<script lang="ts">
	import { FileText, X, AlertTriangle } from 'lucide-svelte';
	import type { Citation } from '$lib/audio/ws-client';

	interface Props {
		citations: Citation[];
	}
	let { citations }: Props = $props();

	let selected = $state<Citation | null>(null);
</script>

<div class="mt-2 flex flex-wrap gap-1.5">
	{#each citations as c}
		<button
			type="button"
			onclick={() => (selected = c)}
			class="font-mono-tech inline-flex items-center gap-1.5 rounded-[4px] border border-[#3B82F6]/45 bg-[#3B82F6]/15 px-2 py-1 text-[11px] text-[#93C5FD] transition-colors hover:border-[#3B82F6] hover:bg-[#3B82F6]/25"
		>
			<FileText size={12} strokeWidth={1.75} />
			<span>[DOC] {c.manual_title.slice(0, 24)}… · p.{c.page_number} · {Math.round(c.score * 100)}% MATCH</span>
		</button>
	{/each}
</div>

{#if selected}
	<div class="fixed inset-0 z-50 flex justify-end bg-black/70" role="dialog" aria-label="Manual Citation Excerpt">
		<div class="flex h-full w-full max-w-md flex-col border-l border-[#242E3F] bg-[#121721] p-4">
			<div class="flex items-center justify-between border-b border-[#242E3F] pb-3">
				<div>
					<div class="font-mono-tech text-[11px] text-[#3B82F6]">GROUNDED OEM CITATION // PAGE {selected.page_number}</div>
					<h3 class="font-display text-sm font-bold text-[#F1F5F9]">{selected.manual_title}</h3>
				</div>
				<button
					type="button"
					onclick={() => (selected = null)}
					class="flex h-10 w-10 items-center justify-center rounded-[4px] border border-[#242E3F] bg-[#19202E] text-[#94A3B8] hover:text-white"
					aria-label="Close citation drawer"
				>
					<X size={18} strokeWidth={1.75} />
				</button>
			</div>

			<div class="mt-4 flex-1 space-y-4 overflow-y-auto">
				<div class="rounded-[4px] border border-[#FFB020]/60 bg-[#FFB020]/10 p-3">
					<div class="font-display flex items-center gap-1.5 text-xs font-bold text-[#FFB020]">
						<AlertTriangle size={14} strokeWidth={1.75} />
						SAFETY INTERLOCK: {selected.safety_level}
					</div>
				</div>

				<div>
					<div class="font-mono-tech mb-1 text-[11px] text-[#64748B]">SECTION</div>
					<div class="text-sm font-semibold text-[#00E5C3]">{selected.section}</div>
				</div>

				<div class="recessed-well p-3.5 text-sm leading-relaxed text-[#F1F5F9]">
					{selected.excerpt}
				</div>
			</div>
		</div>
	</div>
{/if}
