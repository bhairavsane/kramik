<script lang="ts">
	import { ChevronRight, ShieldCheck, X } from 'lucide-svelte';
	import { getUIStrings } from '$lib/stores/i18n';
	import { fieldSession } from '$lib/stores/session.svelte';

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
	const t = $derived(getUIStrings(fieldSession.language));

	function formatTitle(row: AuditRow): string {
		const eq = typeof row.payload?.equipment_id === 'string' ? row.payload.equipment_id : '';
		if (row.operation === 'CREATE_WORK_ORDER') return `${t.sapWoCreated}${eq ? ` · ${eq}` : ''}`;
		if (row.operation === 'RESERVE_SPARE_PART') return `${t.sapPartReserved}${eq ? ` · ${eq}` : ''}`;
		if (row.operation === 'UPDATE_TICKET') return t.snowIncidentUpdated;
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
			return 'Today';
		}
	}
</script>

<div class="divide-y divide-[var(--hairline)]">
	{#if audits.length === 0}
		<p class="py-10 text-center text-[15px] text-[var(--muted)]">{t.noActionsYet}</p>
	{/if}

	{#each audits as row (row.id)}
		<button
			type="button"
			onclick={() => (inspected = row)}
			class="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--surface-alt)]"
		>
			<div class="min-w-0 flex-1">
				<div class="truncate text-[16px] font-medium text-[var(--ink)]">{formatTitle(row)}</div>
				<div class="mt-0.5 flex flex-wrap items-center gap-2 text-[14px] text-[var(--muted)]">
					<span>{formatTech(row.technician_id)}</span>
					<span>·</span>
					<span>{formatTime(row.created_at)}</span>
					{#if row.reference_id}
						<span>·</span>
						<span class="font-mono-code text-[13px] text-[var(--accent)]">{row.reference_id}</span>
					{/if}
				</div>
			</div>

			<div class="flex shrink-0 items-center gap-2.5">
				<span
					class={`rounded-lg px-2.5 py-1 text-[13px] font-medium ${
						row.status === 'CONFIRMED'
							? 'bg-[var(--ok-tint)] text-[var(--ok)]'
							: 'bg-[var(--surface-alt)] text-[var(--muted)]'
					}`}
				>
					{row.status === 'CONFIRMED' ? t.confirmedLabel : t.cancelledLabel}
				</span>
				<ChevronRight size={16} strokeWidth={1.8} class="text-[var(--muted)]" />
			</div>
		</button>
	{/each}
</div>

{#if inspected}
	<div class="fixed inset-0 z-50 flex justify-end bg-[var(--dim)]" role="dialog" aria-label="Action Detail Inspector">
		<div class="tk-surface flex h-full w-full max-w-md flex-col border-l border-[var(--hairline)] p-5">
			<div class="flex items-start justify-between gap-3 border-b border-[var(--hairline)] pb-4">
				<div>
					<div class="text-[13px] font-medium text-[var(--ok)]">Voice read-back verified</div>
					<h3 class="mt-0.5 text-[18px] font-medium text-[var(--ink)]">{formatTitle(inspected)}</h3>
				</div>
				<button
					type="button"
					onclick={() => (inspected = null)}
					class="tk-btn flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface-alt)] text-[var(--ink)]"
					aria-label="Close inspector"
				>
					<X size={18} strokeWidth={1.8} />
				</button>
			</div>

			<div class="mt-4 flex-1 space-y-4 overflow-y-auto">
				<div class="flex items-center gap-2.5 rounded-xl border border-[var(--hairline)] bg-[var(--ok-tint)] px-3.5 py-2.5 text-[14px] font-medium text-[var(--ok)]">
					<ShieldCheck size={16} strokeWidth={1.8} />
					<span>Confirmed aloud by {formatTech(inspected.technician_id)}</span>
				</div>

				<div class="divide-y divide-[var(--hairline)] border-y border-[var(--hairline)] text-[15px]">
					<div class="flex justify-between py-2.5">
						<span class="text-[var(--muted)]">System</span>
						<span class="font-medium text-[var(--ink)]">{inspected.system.replace('_', ' ')}</span>
					</div>
					{#if inspected.reference_id}
						<div class="flex justify-between py-2.5">
							<span class="text-[var(--muted)]">Reference ID</span>
							<span class="font-mono-code font-medium text-[var(--accent)]">{inspected.reference_id}</span>
						</div>
					{/if}
					<div class="flex justify-between gap-4 py-2.5">
						<span class="text-[var(--muted)]">Summary</span>
						<span class="text-right text-[var(--ink)]">{inspected.summary}</span>
					</div>
				</div>

				<div>
					<div class="mb-1.5 text-[13px] font-medium text-[var(--muted)]">ERP payload</div>
					<pre class="font-mono-code whitespace-pre-wrap break-words rounded-xl border border-[var(--hairline)] bg-[var(--surface-alt)] p-3.5 text-[13px] text-[var(--ink)]">{JSON.stringify(inspected.payload, null, 2)}</pre>
				</div>
			</div>
		</div>
	</div>
{/if}
