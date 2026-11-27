<script lang="ts">
	import { onMount } from 'svelte';
	import { Mic, ShieldCheck } from 'lucide-svelte';
	import type { PendingGateAction } from '$lib/stores/session.svelte';

	interface Props {
		action: PendingGateAction;
		onConfirm: () => void;
		onCancel: () => void;
	}
	let { action, onConfirm, onCancel }: Props = $props();

	let secondsLeft = $state(30);

	$effect(() => {
		secondsLeft = action.expires_in_sec || 30;
		const timer = setInterval(() => {
			if (secondsLeft > 0) secondsLeft -= 1;
		}, 1000);
		return () => clearInterval(timer);
	});

	onMount(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onCancel();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	const title = $derived.by(() => {
		if (action.operation === 'CREATE_WORK_ORDER') return 'Confirm SAP Work Order';
		if (action.operation === 'RESERVE_SPARE_PART') return 'Confirm Spare Part Reservation';
		if (action.operation === 'UPDATE_TICKET') return 'Confirm ServiceNow Update';
		return 'Confirm Action';
	});

	const rows = $derived.by(() => {
		const p = action.payload;
		const items: { label: string; value: string; mono?: boolean }[] = [];
		const eq = String(p.equipment_id ?? 'INV-BLR-04');
		items.push({ label: 'Asset', value: eq, mono: true });
		if (p.fault_code) items.push({ label: 'Fault', value: `${String(p.fault_code)} Overvoltage`, mono: false });
		if (p.part_sku) {
			const qty = Number(p.quantity ?? 1);
			items.push({ label: 'Spare Part', value: `${qty}× ${String(p.part_sku)} · Pune Store`, mono: true });
			items.push({ label: 'Estimated Cost', value: '₹18,400', mono: true });
		} else if (action.operation === 'CREATE_WORK_ORDER') {
			items.push({ label: 'Spare Part', value: '1× SKU-IGBT-402 · Pune Store', mono: true });
			items.push({ label: 'Estimated Cost', value: '₹14,200', mono: true });
		}
		if (p.ticket_number) items.push({ label: 'Ticket', value: String(p.ticket_number), mono: true });
		if (p.priority) items.push({ label: 'Priority', value: String(p.priority), mono: false });
		return items;
	});

	const ringDash = 2 * Math.PI * 13;
	const ringOffset = $derived(ringDash * (1 - secondsLeft / (action.expires_in_sec || 30)));
</script>

<div class="fixed inset-x-0 bottom-0 z-50 flex justify-center bg-black/45 p-3 backdrop-blur-sm sm:items-end" role="alertdialog" aria-label={title}>
	<div class="apple-surface apple-ease w-full max-w-lg overflow-hidden rounded-3xl shadow-2xl">
		<div class="h-1 w-full bg-[var(--apple-amber)]"></div>

		<div class="space-y-4 p-5">
			<div class="flex items-center justify-between gap-3">
				<div class="flex items-center gap-2.5">
					<div class="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--amber-tint)] text-[var(--apple-amber)]">
						<ShieldCheck size={18} strokeWidth={1.8} />
					</div>
					<div>
						<h3 class="text-[17px] font-semibold text-[var(--ink)]">{title}</h3>
						<p class="text-[13px] text-[var(--ink-secondary)]">{action.summary}</p>
					</div>
				</div>

				<div class="relative flex h-9 w-9 shrink-0 items-center justify-center" title="{secondsLeft}s remaining">
					<svg class="h-9 w-9 -rotate-90" viewBox="0 0 32 32">
						<circle cx="16" cy="16" r="13" fill="none" stroke="var(--hairline-strong)" stroke-width="2.5" />
						<circle
							cx="16"
							cy="16"
							r="13"
							fill="none"
							stroke="var(--apple-amber)"
							stroke-width="2.5"
							stroke-dasharray={ringDash}
							stroke-dashoffset={ringOffset}
							stroke-linecap="round"
						/>
					</svg>
					<span class="font-mono-code absolute text-[11px] font-semibold text-[var(--ink)]">{secondsLeft}</span>
				</div>
			</div>

			<div class="divide-y divide-[var(--hairline)] overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface-pill)]/50">
				{#each rows as row}
					<div class="flex items-center justify-between px-4 py-2.5 text-[14px]">
						<span class="text-[var(--ink-secondary)]">{row.label}</span>
						<span class={row.mono ? 'font-mono-code font-medium text-[var(--ink)]' : 'font-medium text-[var(--ink)]'}>
							{row.value}
						</span>
					</div>
				{/each}
			</div>

			<div class="flex items-center gap-2 rounded-xl bg-[var(--surface-pill)]/60 px-3.5 py-2 text-[13px] text-[var(--ink-secondary)]">
				<Mic size={15} strokeWidth={1.8} class="shrink-0 text-[var(--gemini-aqua)]" />
				<span>Say <strong class="font-medium text-[var(--ink)]">"Haan, confirm karo"</strong> or tap Confirm</span>
			</div>

			<div class="flex gap-3 pt-1">
				<button
					type="button"
					onclick={onCancel}
					class="apple-ease h-14 flex-1 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-pill)] text-[15px] font-semibold text-[var(--ink)] active:scale-[0.98]"
				>
					Cancel
				</button>
				<button
					type="button"
					onclick={onConfirm}
					class="apple-ease h-14 flex-[1.5] rounded-full text-[15px] font-semibold text-white shadow-lg active:scale-[0.98]"
					style="background: linear-gradient(135deg, #00A896 0%, #2563EB 100%);"
				>
					Confirm Action
				</button>
			</div>
		</div>
	</div>
</div>
