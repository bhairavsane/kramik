<script lang="ts">
	import { Check, Lightbulb, X } from 'lucide-svelte';
	import { getUIStrings } from '$lib/stores/i18n';
	import { fieldSession } from '$lib/stores/session.svelte';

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
	const t = $derived(getUIStrings(fieldSession.language));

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

<div class="tk-surface rounded-2xl p-5">
	<div class="mb-4 flex items-center justify-between border-b border-[var(--hairline)] pb-3.5">
		<div class="flex items-center gap-2">
			<Lightbulb size={17} strokeWidth={1.8} class="text-[var(--warn)]" />
			<h2 class="text-[18px] font-medium text-[var(--ink)]">{t.flywheelTitle}</h2>
		</div>
		<span class="rounded-lg bg-[var(--warn-tint)] px-2.5 py-1 text-[13px] font-medium text-[var(--warn)]">
			{insights.filter((i) => i.status === 'PENDING_REVIEW').length} {t.pendingLabel}
		</span>
	</div>

	<div class="divide-y divide-[var(--hairline)]">
		{#if insights.length === 0}
			<p class="py-8 text-center text-[15px] text-[var(--muted)]">{t.allCapturesReviewed}</p>
		{/if}

		{#each insights as item (item.id)}
			<div class="space-y-3 py-4 first:pt-1 last:pb-1">
				<div class="flex items-center justify-between gap-2">
					<div class="flex items-center gap-2.5">
						<span class="font-mono-code rounded-lg bg-[var(--surface-alt)] px-2.5 py-1 text-[13px] font-medium text-[var(--ink)]">
							{item.equipment_model}
						</span>
						<span class="text-[14px] text-[var(--muted)]">{contributorLabel(item.technician_id)}</span>
					</div>

					<span
						class={`rounded-lg px-2.5 py-1 text-[13px] font-medium ${
							item.status === 'APPROVED'
								? 'bg-[var(--ok-tint)] text-[var(--ok)]'
								: item.status === 'DISCARDED'
									? 'bg-[var(--surface-alt)] text-[var(--muted)]'
									: 'bg-[var(--warn-tint)] text-[var(--warn)]'
						}`}
					>
						{item.status === 'APPROVED' ? t.publishedLabel : item.status === 'DISCARDED' ? t.dismissedLabel : t.needsReviewLabel}
					</span>
				</div>

				<div class="space-y-1.5 text-[15px]">
					<p class="text-[var(--ink)]"><span class="text-[var(--muted)]">{t.symptomLabel}</span> {item.symptom}</p>
					<p class="text-[var(--ink)]"><span class="text-[var(--muted)]">{t.rootCauseLabel}</span> {item.root_cause}</p>
				</div>

				<div>
					<label for="steps-{item.id}" class="mb-1.5 block text-[13px] font-medium text-[var(--muted)]">
						{t.resolutionStepsLabel}
					</label>
					<textarea
						id="steps-{item.id}"
						rows={3}
						disabled={item.status !== 'PENDING_REVIEW'}
						value={getDraft(item)}
						oninput={(e) => setDraft(item.id, (e.currentTarget as HTMLTextAreaElement).value)}
						class="w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface-alt)] p-3 text-[15px] leading-relaxed text-[var(--ink)] disabled:opacity-75"
					></textarea>
				</div>

				{#if item.status === 'PENDING_REVIEW'}
					<div class="flex gap-2.5 pt-1">
						<button
							type="button"
							disabled={busyId === item.id}
							onclick={() => onApprove(item.id, getDraft(item))}
							class="tk-btn flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-[14px] font-medium text-[var(--accent-ink)] disabled:opacity-50"
						>
							<Check size={15} strokeWidth={2} />
							<span>{t.approvePublishBtn}</span>
						</button>
						<button
							type="button"
							disabled={busyId === item.id}
							onclick={() => onDismiss(item.id)}
							class="tk-btn flex h-11 items-center justify-center gap-1 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface-alt)] px-4 text-[14px] font-medium text-[var(--ink)] disabled:opacity-50"
						>
							<X size={15} strokeWidth={1.8} />
							<span>{t.dismissBtn}</span>
						</button>
					</div>
				{/if}
			</div>
		{/each}
	</div>
</div>
