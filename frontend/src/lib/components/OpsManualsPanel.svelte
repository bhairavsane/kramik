<script lang="ts">
	import { BookOpen, Search, UploadCloud } from 'lucide-svelte';
	import { KramikWSClient, type ServerEvent } from '$lib/audio/ws-client';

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
		form.append('equipment_family', 'SOLAR_INVERTER');
		form.append('tenant_id', 'plant-pune-02');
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

<div class="space-y-4 p-4">
	<!-- Test Search mini-bar -->
	<form onsubmit={runTestSearch} class="flex gap-2">
		<div class="relative flex-1">
			<Search size={15} strokeWidth={1.8} class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
			<input
				type="text"
				bind:value={searchQuery}
				placeholder="Test manual search (e.g., ABB PVS-100 E04)..."
				class="w-full rounded-full border border-[var(--hairline)] bg-[var(--surface-pill)]/70 py-2 pr-4 pl-9 text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--gemini-blue)] focus:outline-none"
			/>
		</div>
		<button
			type="submit"
			disabled={searching}
			class="apple-ease rounded-full bg-[var(--gemini-blue)] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
		>
			{searching ? 'Checking...' : 'Test Search'}
		</button>
	</form>

	{#if searchResult}
		<div class="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-pill)]/50 p-3.5 text-[13px] leading-relaxed text-[var(--ink)]">
			{searchResult}
		</div>
	{/if}

	<!-- Clean PDF Dropzone -->
	<label class="apple-ease flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[var(--hairline-strong)] bg-[var(--surface-pill)]/35 px-4 py-5 text-[14px] font-medium text-[var(--ink)] hover:border-[var(--gemini-blue)]">
		<UploadCloud size={18} strokeWidth={1.8} class="text-[var(--gemini-blue)]" />
		<span>{uploading ? 'Processing PDF sections...' : 'Drop OEM PDF manual here or tap to upload'}</span>
		<input type="file" accept="application/pdf" onchange={handlePDF} class="hidden" disabled={uploading} />
	</label>

	{#if uploadNote}
		<p class="text-[13px] font-medium text-[var(--apple-green)]">{uploadNote}</p>
	{/if}

	<!-- Manual list -->
	<div class="divide-y divide-[var(--hairline)] overflow-hidden rounded-2xl border border-[var(--hairline)]">
		{#each manuals as m (m.doc_id)}
			<div class="flex items-center justify-between gap-3 px-4 py-3">
				<div class="flex min-w-0 items-center gap-3">
					<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-pill)] text-[var(--gemini-blue)]">
						<BookOpen size={16} strokeWidth={1.8} />
					</div>
					<div class="min-w-0">
						<div class="truncate text-[14px] font-medium text-[var(--ink)]">{m.title}</div>
						<div class="text-[12px] text-[var(--ink-secondary)]">
							{m.equipment_family.replaceAll('_', ' ').toLowerCase()} · {formatDate(m.indexed_at)}
						</div>
					</div>
				</div>
				<span class="font-mono-code shrink-0 rounded-full bg-[var(--surface-pill)] px-2.5 py-1 text-[12px] text-[var(--ink-secondary)]">
					{m.chunk_count} {m.chunk_count === 1 ? 'section' : 'sections'}
				</span>
			</div>
		{/each}
	</div>
</div>
