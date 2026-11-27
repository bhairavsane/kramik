<script lang="ts">
	import { Check, Sparkles, X } from 'lucide-svelte';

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
		onApprove: (id: string, editedSteps: string) => void;
		onDismiss: (id: string) => void;
	}
	let { insights, busyId, onApprove, onDismiss }: Props = $props();

	let drafts = $state<Record<string, string>>({});

	function getDraft(item: OpsInsight): string {
		return drafts[item.id] ?? item.resolution_steps;
	}

	function setDraft(id: string, val: string): void {
		drafts = { ...drafts, [id]: val };
	}

	function contributorLabel(id: string): string {
		return id === 'TECH-104' ? 'Rakesh K.' : id;
	}
</script>

<div class="apple-surface rounded-3xl p-5">
	<div class="mb-4 flex items-center justify-between">
		<div class="flex items-center gap-2">
			<Sparkles size={17} strokeWidth={1.8} class="text-[var(--apple-amber)]" />
			<h2 class="text-[17px] font-semibold text-[var(--ink)]">Knowledge Flywheel Review</h2>
		</div>
		<span class="rounded-full bg-[var(--amber-tint)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--apple-amber)]">
			{insights.filter((i) => i.status === 'PENDING_REVIEW').length} Pending
		</span>
	</div>

	<div class="space-y-4">
		{#if insights.length === 0}
			<p class="py-8 text-center text-[14px] text-[var(--ink-secondary)]">All technician field captures have been reviewed.</p>
		{/if}

		{#each insights as item (item.id)}
			<div class="space-y-3 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-pill)]/35 p-4">
				<div class="flex items-center justify-between gap-2">
					<div class="flex items-center gap-2">
						<span class="font-mono-code rounded-full bg-[var(--surface-pill)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--ink)]">
							{item.equipment_model}
						</span>
						<span class="text-[13px] text-[var(--ink-secondary)]">{contributorLabel(item.technician_id)}</span>
					</div>

					<span
						class={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${
							item.status === 'APPROVED'
								? 'bg-[var(--green-tint)] text-[var(--apple-green)]'
								: item.status === 'DISCARDED'
									? 'bg-[var(--surface-pill)] text-[var(--ink-muted)]'
									: 'bg-[var(--amber-tint)] text-[var(--apple-amber)]'
						}`}
					>
						{item.status === 'APPROVED' ? 'Published' : item.status === 'DISCARDED' ? 'Dismissed' : 'Needs Review'}
					</span>
				</div>

				<div class="space-y-1.5 text-[14px]">
					<p class="text-[var(--ink)]"><span class="text-[var(--ink-secondary)]">Symptom:</span> {item.symptom}</p>
					<p class="text-[var(--ink)]"><span class="text-[var(--ink-secondary)]">Root Cause:</span> {item.root_cause}</p>
				</div>

				<div>
					<label for="steps-{item.id}" class="mb-1 block text-[12px] font-medium text-[var(--ink-secondary)]">
						Resolution Steps (editable before publishing)
					</label>
					<textarea
						id="steps-{item.id}"
						rows={3}
						disabled={item.status !== 'PENDING_REVIEW'}
						value={getDraft(item)}
						oninput={(e) => setDraft(item.id, (e.currentTarget as HTMLTextAreaElement).value)}
						class="w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-3 text-[13px] leading-relaxed text-[var(--ink)] focus:border-[var(--gemini-blue)] focus:outline-none disabled:opacity-75"
					></textarea>
				</div>

				{#if item.status === 'PENDING_REVIEW'}
					<div class="flex gap-2.5 pt-1">
						<button
							type="button"
							disabled={busyId === item.id}
							onclick={() => onApprove(item.id, getDraft(item))}
							class="apple-ease flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--gemini-blue)] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
						>
							<Check size={15} strokeWidth={2} />
							Approve & Publish to Fleet
						</button>
						<button
							type="button"
							disabled={busyId === item.id}
							onclick={() => onDismiss(item.id)}
							class="apple-ease flex h-11 items-center justify-center gap-1 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-pill)] px-4 text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] disabled:opacity-50"
						>
							<X size={15} strokeWidth={1.8} />
							Dismiss
						</button>
					</div>
				{/if}
			</div>
		{/each}
	</div>
</div>
