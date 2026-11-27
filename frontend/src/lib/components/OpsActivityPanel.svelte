<script lang="ts">
	import { ChevronRight, ShieldCheck, X } from 'lucide-svelte';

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

	interface Props {
		audits: AuditRow[];
	}
	let { audits }: Props = $props();

	let inspected = $state<AuditRow | null>(null);

	function formatTitle(row: AuditRow): string {
		const eq = typeof row.payload?.equipment_id === 'string' ? row.payload.equipment_id : '';
		if (row.operation === 'CREATE_WORK_ORDER') return `SAP Work Order Created${eq ? ` · ${eq}` : ''}`;
		if (row.operation === 'RESERVE_SPARE_PART') return `SAP Spare Part Reserved${eq ? ` · ${eq}` : ''}`;
		if (row.operation === 'UPDATE_TICKET') return 'ServiceNow Incident Updated';
		return row.summary;
	}

	function formatTech(id: string): string {
		if (id === 'TECH-104') return 'Rakesh K.';
		if (id === 'TECH-108') return 'Vikram S.';
		return id;
	}

	function formatTime(iso: string): string {
		try {
			return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
		} catch {
			return 'Just now';
		}
	}
</script>

<div class="divide-y divide-[var(--hairline)]">
	{#if audits.length === 0}
		<p class="py-10 text-center text-[14px] text-[var(--ink-secondary)]">No enterprise actions recorded yet.</p>
	{/if}

	{#each audits as row (row.id)}
		<button
			type="button"
			onclick={() => (inspected = row)}
			class="apple-ease flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[var(--surface-pill)]/40"
		>
			<div class="min-w-0 flex-1">
				<div class="truncate text-[15px] font-medium text-[var(--ink)]">{formatTitle(row)}</div>
				<div class="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-[var(--ink-secondary)]">
					<span>{formatTech(row.technician_id)}</span>
					<span>·</span>
					<span>{formatTime(row.created_at)}</span>
					{#if row.reference_id}
						<span>·</span>
						<span class="font-mono-code text-[12px] text-[var(--gemini-blue)]">{row.reference_id}</span>
					{/if}
				</div>
			</div>

			<div class="flex shrink-0 items-center gap-2.5">
				<span
					class={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${
						row.status === 'CONFIRMED'
							? 'bg-[var(--green-tint)] text-[var(--apple-green)]'
							: 'bg-[var(--surface-pill)] text-[var(--ink-secondary)]'
					}`}
				>
					{row.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
				</span>
				<ChevronRight size={16} strokeWidth={1.8} class="text-[var(--ink-muted)]" />
			</div>
		</button>
	{/each}
</div>

{#if inspected}
	<div class="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs" role="dialog" aria-label="Action Detail Inspector">
		<div class="apple-surface flex h-full w-full max-w-md flex-col border-l border-[var(--hairline)] p-5 shadow-2xl">
			<div class="flex items-start justify-between gap-3 border-b border-[var(--hairline)] pb-4">
				<div>
					<div class="text-[12px] font-medium text-[var(--apple-green)]">Voice Read-Back Verified</div>
					<h3 class="mt-0.5 text-[18px] font-semibold text-[var(--ink)]">{formatTitle(inspected)}</h3>
				</div>
				<button
					type="button"
					onclick={() => (inspected = null)}
					class="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)]"
					aria-label="Close inspector"
				>
					<X size={18} strokeWidth={1.8} />
				</button>
			</div>

			<div class="mt-4 flex-1 space-y-4 overflow-y-auto">
				<div class="flex items-center gap-2.5 rounded-2xl bg-[var(--green-tint)] px-3.5 py-2.5 text-[13px] text-[var(--apple-green)]">
					<ShieldCheck size={16} strokeWidth={1.8} />
					<span>Read-back confirmed by {formatTech(inspected.technician_id)}</span>
				</div>

				<div class="divide-y divide-[var(--hairline)] rounded-2xl border border-[var(--hairline)] bg-[var(--surface-pill)]/40 text-[14px]">
					<div class="flex justify-between px-4 py-2.5">
						<span class="text-[var(--ink-secondary)]">System</span>
						<span class="font-medium text-[var(--ink)]">{inspected.system.replace('_', ' ')}</span>
					</div>
					{#if inspected.reference_id}
						<div class="flex justify-between px-4 py-2.5">
							<span class="text-[var(--ink-secondary)]">Reference ID</span>
							<span class="font-mono-code font-medium text-[var(--gemini-blue)]">{inspected.reference_id}</span>
						</div>
					{/if}
					<div class="flex justify-between px-4 py-2.5">
						<span class="text-[var(--ink-secondary)]">Summary</span>
						<span class="max-w-[220px] text-right text-[var(--ink)]">{inspected.summary}</span>
					</div>
				</div>

				<div>
					<div class="mb-1.5 text-[13px] font-medium text-[var(--ink-secondary)]">SAP / ServiceNow Payload</div>
					<pre class="font-mono-code whitespace-pre-wrap break-words rounded-2xl border border-[var(--hairline)] bg-[var(--surface-pill)]/40 p-3.5 text-[12px] text-[var(--ink)]">{JSON.stringify(inspected.payload, null, 2)}</pre>
				</div>
			</div>
		</div>
	</div>
{/if}
