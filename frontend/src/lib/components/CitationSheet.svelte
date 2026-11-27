<script lang="ts">
	import { BookOpen, ShieldAlert, X } from 'lucide-svelte';
	import type { Citation } from '$lib/audio/ws-client';

	interface Props {
		citations: Citation[];
	}
	let { citations }: Props = $props();

	let selected = $state<Citation | null>(null);

	function shortName(title: string): string {
		if (title.includes('ABB')) return 'ABB PVS-100 Manual';
		if (title.includes('Siemens')) return 'Siemens 3WL Manual';
		if (title.includes('Kirloskar')) return 'Kirloskar Pump SOP';
		return title.slice(0, 26);
	}
</script>

<div class="mt-2.5 flex flex-wrap gap-2">
	{#each citations as c}
		<button
			type="button"
			onclick={() => (selected = c)}
			class="apple-ease inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-pill)] px-3 py-1.5 text-[13px] font-medium text-[var(--ink)] hover:border-[var(--gemini-blue)]"
		>
			<BookOpen size={13} strokeWidth={1.8} class="text-[var(--gemini-blue)]" />
			<span>{shortName(c.manual_title)} · <span class="font-mono-code">p.{c.page_number}</span></span>
		</button>
	{/each}
</div>

{#if selected}
	<div
		class="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center sm:p-4"
		role="dialog"
		aria-label="Manual Source Excerpt"
	>
		<div class="apple-surface apple-ease w-full max-w-lg rounded-t-3xl p-5 shadow-2xl sm:rounded-3xl">
			<div class="flex items-start justify-between gap-3 border-b border-[var(--hairline)] pb-3.5">
				<div>
					<div class="text-[12px] font-medium text-[var(--gemini-blue)]">
						Grounded OEM Reference · <span class="font-mono-code">Page {selected.page_number}</span>
					</div>
					<h3 class="mt-0.5 text-[17px] font-semibold text-[var(--ink)]">{selected.manual_title}</h3>
				</div>
				<button
					type="button"
					onclick={() => (selected = null)}
					class="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
					aria-label="Close source sheet"
				>
					<X size={18} strokeWidth={1.8} />
				</button>
			</div>

			<div class="mt-4 space-y-3.5">
				<div class="flex items-center gap-2 rounded-2xl bg-[var(--amber-tint)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--apple-amber)]">
					<ShieldAlert size={16} strokeWidth={1.8} class="shrink-0" />
					<span>Safety Protocol: {selected.safety_level.replaceAll('_', ' ')}</span>
				</div>

				<div class="text-[14px] font-semibold text-[var(--ink)]">{selected.section}</div>

				<div class="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-pill)]/50 p-4 text-[15px] leading-relaxed text-[var(--ink)]">
					{selected.excerpt}
				</div>
			</div>
		</div>
	</div>
{/if}
