<script lang="ts">
	import { BookOpen, ShieldAlert, X } from 'lucide-svelte';
	import type { Citation } from '$lib/audio/ws-client';

	interface Props {
		citations: Citation[];
	}
	let { citations }: Props = $props();

	let selected = $state<Citation | null>(null);

	function shortName(title: string): string {
		if (title.includes('ABB')) return 'ABB PVS-100';
		if (title.includes('Siemens')) return 'Siemens 3WL';
		if (title.includes('Kirloskar')) return 'Kirloskar SOP';
		return title.slice(0, 22);
	}
</script>

<div class="flex flex-wrap gap-1.5 pt-1">
	{#each citations as c}
		<button
			type="button"
			onclick={() => (selected = c)}
			class="tk-btn inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline-strong)] bg-[var(--accent-tint)] px-3 py-1 text-[12.5px] font-medium text-[var(--ink)]"
		>
			<BookOpen size={13} strokeWidth={1.8} class="text-[var(--accent)]" />
			<span>{shortName(c.manual_title)} · <span class="font-mono-code">p.{c.page_number}</span></span>
		</button>
	{/each}
</div>

{#if selected}
	<div class="fixed inset-0 z-50 flex items-end justify-center bg-[var(--dim)] backdrop-blur-xs sm:items-center sm:p-4" role="dialog" aria-label="Manual Source Excerpt">
		<div class="tk-surface w-full max-w-lg rounded-t-3xl p-5 sm:rounded-3xl">
			<div class="flex items-start justify-between gap-3 border-b border-[var(--hairline)] pb-3.5">
				<div>
					<div class="text-[12.5px] font-medium text-[var(--accent)]">
						OEM Reference · <span class="font-mono-code">Page {selected.page_number}</span>
					</div>
					<h3 class="mt-0.5 text-[17px] font-medium text-[var(--ink)]">{selected.manual_title}</h3>
				</div>
				<button
					type="button"
					onclick={() => (selected = null)}
					class="tk-btn flex h-10 w-10 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface-alt)] text-[var(--ink)]"
					aria-label="Close source sheet"
				>
					<X size={17} strokeWidth={1.8} />
				</button>
			</div>

			<div class="mt-4 space-y-3.5">
				<div class="flex items-center gap-2.5 rounded-2xl bg-[var(--warn-tint)] px-3.5 py-2.5 text-[13.5px] font-medium text-[var(--warn)]">
					<ShieldAlert size={15} strokeWidth={1.8} class="shrink-0" />
					<span>Safety protocol: {selected.safety_level.replaceAll('_', ' ').toLowerCase()}</span>
				</div>

				<div class="text-[14.5px] font-medium text-[var(--ink)]">{selected.section}</div>

				<div class="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-alt)] p-4 text-[15px] leading-relaxed text-[var(--ink)]">
					{selected.excerpt}
				</div>
			</div>
		</div>
	</div>
{/if}
