<script lang="ts">
	import { CheckCircle2, Trash2, Sparkles } from 'lucide-svelte';
	import TelemetryCard from './TelemetryCard.svelte';

	export interface OpsInsight {
		id: string;
		equipment_model: string;
		technician_id: string;
		symptom: string;
		root_cause: string;
		resolution_steps: string;
		status: string;
		created_at: string;
	}

	interface Props {
		insights: OpsInsight[];
		busyId: string | null;
		onApprove: (id: string) => void;
		onDiscard: (id: string) => void;
	}
	let { insights, busyId, onApprove, onDiscard }: Props = $props();
</script>

<TelemetryCard className="p-4">
	<div class="mb-3 flex items-center justify-between border-b border-[#242E3F] pb-2.5">
		<div class="flex items-center gap-2">
			<Sparkles size={16} strokeWidth={1.75} class="text-[#FFB020]" />
			<h2 class="font-display text-sm font-bold text-[#F1F5F9]">SPOKEN KNOWLEDGE FLYWHEEL QUEUE</h2>
		</div>
		<span class="font-mono-tech text-[11px] text-[#FFB020]">
			{insights.filter((i) => i.status === 'PENDING_REVIEW').length} PENDING
		</span>
	</div>

	<div class="space-y-3">
		{#if insights.length === 0}
			<p class="py-8 text-center text-xs text-[#64748B]">No field-captured insights queued yet.</p>
		{/if}

		{#each insights as item (item.id)}
			<div class="recessed-well space-y-2 p-3">
				<div class="flex items-center justify-between">
					<span class="font-mono-tech text-[11px] font-semibold text-[#00E5C3]">
						{item.equipment_model} · {item.technician_id}
					</span>
					<span
						class={`font-mono-tech rounded-[3px] px-1.5 py-0.5 text-[10px] font-semibold ${
							item.status === 'APPROVED'
								? 'bg-[#00E5C3]/15 text-[#00E5C3]'
								: item.status === 'DISCARDED'
									? 'bg-[#64748B]/20 text-[#94A3B8]'
									: 'bg-[#FFB020]/15 text-[#FFB020]'
						}`}
					>
						{item.status}
					</span>
				</div>

				<div class="text-xs text-[#F1F5F9]"><span class="text-[#94A3B8]">Symptom:</span> {item.symptom}</div>
				<div class="text-xs text-[#F1F5F9]"><span class="text-[#94A3B8]">Root Cause:</span> {item.root_cause}</div>
				<div class="rounded-[3px] border border-[#242E3F] bg-[#121721] p-2 text-xs text-[#94A3B8]">
					{item.resolution_steps}
				</div>

				{#if item.status === 'PENDING_REVIEW'}
					<div class="flex gap-2 pt-1">
						<button
							type="button"
							disabled={busyId === item.id}
							onclick={() => onApprove(item.id)}
							class="font-display flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[4px] bg-[#00E5C3] px-3 text-[11px] font-bold text-[#051B16] disabled:opacity-50"
						>
							<CheckCircle2 size={14} strokeWidth={1.75} />
							APPROVE & INDEX TO PINECONE
						</button>
						<button
							type="button"
							disabled={busyId === item.id}
							onclick={() => onDiscard(item.id)}
							class="font-display flex h-10 items-center justify-center gap-1 rounded-[4px] border border-[#EF4444]/60 bg-[#EF4444]/15 px-3 text-[11px] font-bold text-[#EF4444] disabled:opacity-50"
						>
							<Trash2 size={14} strokeWidth={1.75} />
							DISCARD
						</button>
					</div>
				{/if}
			</div>
		{/each}
	</div>
</TelemetryCard>
