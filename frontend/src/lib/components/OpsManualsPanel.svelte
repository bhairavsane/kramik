<script lang="ts">
	import { BookOpen, Search, UploadCloud } from 'lucide-svelte';
	import { KramikWSClient, type ServerEvent } from '$lib/audio/ws-client';
	import { fieldSession } from '$lib/stores/session.svelte';

	export interface ManualRow {
		doc_id: string;
		title: string;
		equipment_family: string;
		namespace: string;
		chunk_count: number;
		source_type: string;
		indexed_at?: string;
	}

	interface Props {
		manuals: ManualRow[];
		apiBase: string;
		onUploaded: () => Promise<void>;
	}
	let { manuals, apiBase, onUploaded }: Props = $props();

	let uploading = $state(false);
	let uploadNote = $state<string | null>(null);
	let equipmentFamily = $state('SOLAR_INVERTER');
	let searchQuery = $state('');
	let searchResult = $state<string | null>(null);
	let searching = $state(false);

	async function handlePDF(e: Event): Promise<void> {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		uploading = true;
		uploadNote = null;
		const form = new FormData();
		form.append('file', file);
		form.append('title', file.name.replace(/\.pdf$/i, ''));
		form.append('equipment_family', equipmentFamily);
		form.append('tenant_id', fieldSession.siteId || 'plant-pune-02');
		try {
			const res = await fetch(`${apiBase}/api/manuals/upload`, { method: 'POST', body: form });
			const data = (await res.json()) as { manual?: ManualRow; error?: string };
			uploadNote = res.ok
				? `Indexed ${data.manual?.chunk_count ?? 0} sections from ${data.manual?.title ?? file.name}`
				: (data.error ?? 'Upload failed');
			if (res.ok) await onUploaded();
		} finally {
			uploading = false;
			input.value = '';
		}
	}

	function runTestSearch(e: SubmitEvent): void {
		e.preventDefault();
		if (!searchQuery.trim() || searching) return;
		searching = true;
		searchResult = null;
		const client = new KramikWSClient({
			onOpen: () => client.sendTextTurn(searchQuery.trim()),
			onClose: () => {
				searching = false;
			},
			onAudio24k: () => {},
			onEvent: (ev: ServerEvent) => {
				if (ev.type === 'transcript.agent' && ev.text) {
					searchResult = ev.text;
					searching = false;
					client.close();
				}
			}
		});
		client.connect('plant-pune-02', 'OPS-SUPERVISOR');
	}

	function formatDate(iso?: string): string {
		if (!iso) return 'Updated today';
		try {
			return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
		} catch {
			return 'Updated today';
		}
	}
</script>

<div class="space-y-4 p-5">
	<form onsubmit={runTestSearch} class="flex gap-2">
		<div class="relative flex-1">
			<Search size={16} strokeWidth={1.8} class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--muted)]" />
			<input
				type="text"
				bind:value={searchQuery}
				placeholder="Query indexed manuals (for example: ABB PVS-100 E04)..."
				class="h-11 w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface-alt)] pr-4 pl-10 text-[15px] text-[var(--ink)] placeholder:text-[var(--muted)]"
			/>
		</div>
		<button
			type="submit"
			disabled={searching}
			class="tk-btn h-11 rounded-xl bg-[var(--accent)] px-4 text-[14px] font-medium text-[var(--accent-ink)] disabled:opacity-50"
		>
			{searching ? 'Searching...' : 'Search manuals'}
		</button>
	</form>

	{#if searchResult}
		<div class="rounded-xl border border-[var(--hairline)] bg-[var(--surface-alt)] p-4 text-[15px] leading-relaxed text-[var(--ink)]">
			{searchResult}
		</div>
	{/if}

	<div class="flex flex-col gap-2 sm:flex-row">
		<select
			bind:value={equipmentFamily}
			aria-label="Equipment family"
			class="h-12 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface-alt)] px-3.5 text-[14px] font-medium text-[var(--ink)]"
		>
			<option value="SOLAR_INVERTER">Solar Inverter</option>
			<option value="AIR_CIRCUIT_BREAKER">Air Circuit Breaker</option>
			<option value="INDUSTRIAL_PUMP">Industrial Pump</option>
		</select>
		<label class="tk-btn flex flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-dashed border-[var(--hairline-strong)] bg-[var(--surface-alt)] px-4 py-3 text-[15px] font-medium text-[var(--ink)]">
			<UploadCloud size={18} strokeWidth={1.8} class="text-[var(--accent)]" />
			<span>{uploading ? 'Processing PDF sections...' : 'Upload OEM PDF manual'}</span>
			<input type="file" accept="application/pdf" onchange={handlePDF} class="hidden" disabled={uploading} />
		</label>
	</div>

	{#if uploadNote}
		<p class="text-[14px] font-medium text-[var(--ok)]">{uploadNote}</p>
	{/if}

	<div class="divide-y divide-[var(--hairline)] border-t border-[var(--hairline)]">
		{#each manuals as m (m.doc_id)}
			<div class="flex items-center justify-between gap-3 py-3.5">
				<div class="flex min-w-0 items-center gap-3">
					<div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-alt)] text-[var(--accent)]">
						<BookOpen size={17} strokeWidth={1.8} />
					</div>
					<div class="min-w-0">
						<div class="truncate text-[16px] font-medium text-[var(--ink)]">{m.title}</div>
						<div class="text-[13px] text-[var(--muted)]">
							{m.equipment_family.replaceAll('_', ' ').toLowerCase()} · {formatDate(m.indexed_at)}
						</div>
					</div>
				</div>
				<span class="font-mono-code shrink-0 rounded-lg bg-[var(--surface-alt)] px-2.5 py-1 text-[13px] text-[var(--muted)]">
					{m.chunk_count} {m.chunk_count === 1 ? 'section' : 'sections'}
				</span>
			</div>
		{/each}
	</div>
</div>
