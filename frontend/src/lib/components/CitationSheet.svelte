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

<div class="mt-2 flex flex-wrap gap-2">
	{#each citations as c}
		<button
			type="button"
			onclick={() => (selected = c)}
			class="tk-btn inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface)] px-3.5 py-2 text-[14px] font-medium text-[var(--ink)]"
		>
			<BookOpen size={15} strokeWidth={1.8} class="text-[var(--accent)]" />
			<span>{shortName(c.manual_title)} · <span class="font-mono-code">p.{c.page_number}</span></span>
		</button>
	{/each}
</div>

{#if selected}
	<div class="fixed inset-0 z-50 flex items-end justify-center bg-[var(--dim)] sm:items-center sm:p-4" role="dialog" aria-label="Manual Source Excerpt">
		<div class="tk-surface w-full max-w-lg rounded-t-2xl p-5 sm:rounded-2xl">
			<div class="flex items-start justify-between gap-3 border-b border-[var(--hairline)] pb-3.5">
				<div>
					<div class="text-[13px] font-medium text-[var(--accent)]">
						OEM Reference · <span class="font-mono-code">Page {selected.page_number}</span>
					</div>
					<h3 class="mt-0.5 text-[18px] font-medium text-[var(--ink)]">{selected.manual_title}</h3>
				</div>
				<button
					type="button"
					onclick={() => (selected = null)}
					class="tk-btn flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface-alt)] text-[var(--ink)]"
					aria-label="Close source sheet"
				>
					<X size={18} strokeWidth={1.8} />
				</button>
			</div>

			<div class="mt-4 space-y-3.5">
				<div class="flex items-center gap-2.5 rounded-xl border border-[var(--warn)]/35 bg-[var(--warn-tint)] px-3.5 py-2.5 text-[14px] font-medium text-[var(--warn)]">
					<ShieldAlert size={16} strokeWidth={1.8} class="shrink-0" />
					<span>Safety protocol: {selected.safety_level.replaceAll('_', ' ').toLowerCase()}</span>
				</div>

				<div class="text-[15px] font-medium text-[var(--ink)]">{selected.section}</div>

				<div class="rounded-xl border border-[var(--hairline)] bg-[var(--surface-alt)] p-4 text-[16px] leading-relaxed text-[var(--ink)]">
					{selected.excerpt}
				</div>
			</div>
		</div>
	</div>
{/if}
