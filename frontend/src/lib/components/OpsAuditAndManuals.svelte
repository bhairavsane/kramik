<script lang="ts">
	import { FileUp, ShieldCheck, ChevronDown, ChevronRight } from 'lucide-svelte';
	import TelemetryCard from './TelemetryCard.svelte';

	export interface AuditRow {
		id: string;
		action_id: string;
		system: string;
		operation: string;
		technician_id: string;
		status: string;
		reference_id?: string;
		summary: string;
		payload: Record<string, unknown>;
		created_at: string;
	}

	export interface ManualRow {
		doc_id: string;
		title: string;
		equipment_family: string;
		namespace: string;
		chunk_count: number;
		source_type: string;
	}

	interface Props {
		audits: AuditRow[];
		manuals: ManualRow[];
		apiBase: string;
		onUploaded: () => Promise<void>;
	}
	let { audits, manuals, apiBase, onUploaded }: Props = $props();

	let activeTab = $state<'audit' | 'manuals'>('audit');
	let expandedId = $state<string | null>(null);
	let uploading = $state(false);
	let uploadTitle = $state('');
	let uploadFamily = $state('SOLAR_INVERTER');
	let uploadStatus = $state<string | null>(null);

	async function handlePDFUpload(e: Event): Promise<void> {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		uploading = true;
		uploadStatus = null;
		const form = new FormData();
		form.append('file', file);
		form.append('title', uploadTitle || file.name.replace(/\.pdf$/i, ''));
		form.append('equipment_family', uploadFamily);
		form.append('tenant_id', 'plant-pune-02');
		try {
			const res = await fetch(`${apiBase}/api/manuals/upload`, { method: 'POST', body: form });
			const data = (await res.json()) as { manual?: ManualRow; error?: string };
			if (!res.ok) {
				uploadStatus = data.error ?? 'Upload failed';
			} else {
				uploadStatus = `Indexed ${data.manual?.chunk_count ?? 0} chunks into ${data.manual?.namespace ?? 'Pinecone'}`;
				uploadTitle = '';
				await onUploaded();
			}
		} finally {
			uploading = false;
			input.value = '';
		}
	}
</script>

<TelemetryCard className="p-4">
	<div class="mb-3 flex gap-2 border-b border-[#242E3F] pb-2.5">
		<button
			type="button"
			onclick={() => (activeTab = 'audit')}
			class={`font-display rounded-[4px] px-3 py-1.5 text-xs font-bold ${activeTab === 'audit' ? 'bg-[#00E5C3] text-[#051B16]' : 'bg-[#19202E] text-[#94A3B8]'}`}
		>
			ENTERPRISE AUDIT LOG ({audits.length})
		</button>
		<button
			type="button"
			onclick={() => (activeTab = 'manuals')}
			class={`font-display rounded-[4px] px-3 py-1.5 text-xs font-bold ${activeTab === 'manuals' ? 'bg-[#00E5C3] text-[#051B16]' : 'bg-[#19202E] text-[#94A3B8]'}`}
		>
			OEM MANUALS & PDF INGEST ({manuals.length})
		</button>
	</div>

	{#if activeTab === 'audit'}
		<div class="space-y-2">
			{#each audits as row (row.id)}
				<div class="recessed-well p-2.5">
					<button
						type="button"
						onclick={() => (expandedId = expandedId === row.id ? null : row.id)}
						class="flex w-full items-center justify-between gap-2 text-left"
					>
						<div class="min-w-0 flex-1">
							<div class="font-mono-tech flex items-center gap-2 text-[11px]">
								<ShieldCheck size={13} strokeWidth={1.75} class="text-[#00E5C3]" />
								<span class="font-semibold text-[#F1F5F9]">{row.system} · {row.operation}</span>
								{#if row.reference_id}
									<span class="text-[#00E5C3]">{row.reference_id}</span>
								{/if}
							</div>
							<div class="truncate text-xs text-[#94A3B8]">{row.summary}</div>
						</div>
						<div class="flex items-center gap-2">
							<span class={`font-mono-tech rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold ${row.status === 'CONFIRMED' ? 'bg-[#00E5C3]/15 text-[#00E5C3]' : 'bg-[#EF4444]/15 text-[#EF4444]'}`}>
								{row.status}
							</span>
							{#if expandedId === row.id}
								<ChevronDown size={14} strokeWidth={1.75} class="text-[#64748B]" />
							{:else}
								<ChevronRight size={14} strokeWidth={1.75} class="text-[#64748B]" />
							{/if}
						</div>
					</button>
					{#if expandedId === row.id}
						<pre class="font-mono-tech mt-2 overflow-x-auto rounded-[3px] border border-[#242E3F] bg-[#0B0E14] p-2 text-[11px] text-[#94A3B8]">{JSON.stringify(row.payload, null, 2)}</pre>
					{/if}
				</div>
			{/each}
		</div>
	{:else}
		<div class="space-y-3">
			<div class="recessed-well space-y-2 p-3">
				<div class="font-display text-xs font-bold text-[#00E5C3]">UPLOAD OEM SERVICE MANUAL (.PDF)</div>
				<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
					<input type="text" bind:value={uploadTitle} placeholder="Manual title (optional)" class="rounded-[4px] border border-[#242E3F] bg-[#121721] px-2.5 py-1.5 text-xs text-[#F1F5F9]" />
					<select bind:value={uploadFamily} class="font-mono-tech rounded-[4px] border border-[#242E3F] bg-[#121721] px-2.5 py-1.5 text-xs text-[#F1F5F9]">
						<option value="SOLAR_INVERTER">SOLAR_INVERTER</option>
						<option value="AIR_CIRCUIT_BREAKER">AIR_CIRCUIT_BREAKER</option>
						<option value="INDUSTRIAL_PUMP">INDUSTRIAL_PUMP</option>
					</select>
				</div>
				<label class="font-display flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-dashed border-[#00E5C3]/60 bg-[#00E5C3]/10 text-xs font-bold text-[#00E5C3]">
					<FileUp size={16} strokeWidth={1.75} />
					{uploading ? 'CHUNKING & INDEXING...' : 'SELECT PDF TO CHUNK & UPSERT'}
					<input type="file" accept="application/pdf" onchange={handlePDFUpload} class="hidden" disabled={uploading} />
				</label>
				{#if uploadStatus}
					<div class="font-mono-tech text-[11px] text-[#00E5C3]">{uploadStatus}</div>
				{/if}
			</div>

			<div class="space-y-2">
				{#each manuals as m (m.doc_id)}
					<div class="recessed-well flex items-center justify-between p-2.5">
						<div>
							<div class="text-xs font-semibold text-[#F1F5F9]">{m.title}</div>
							<div class="font-mono-tech text-[10px] text-[#94A3B8]">{m.doc_id} · {m.equipment_family} · {m.namespace}</div>
						</div>
						<span class="font-mono-tech rounded-[3px] border border-[#3B82F6]/40 bg-[#3B82F6]/15 px-2 py-0.5 text-[10px] text-[#93C5FD]">
							{m.chunk_count} CHUNKS
						</span>
					</div>
				{/each}
			</div>
		</div>
	{/if}
</TelemetryCard>
