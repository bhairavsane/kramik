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
		if (action.operation === 'CREATE_WORK_ORDER') return 'Confirm SAP work order';
		if (action.operation === 'RESERVE_SPARE_PART') return 'Confirm spare reservation';
		if (action.operation === 'UPDATE_TICKET') return 'Confirm ServiceNow update';
		return 'Confirm action';
	});

	const buttonLabel = $derived.by(() => {
		if (action.operation === 'CREATE_WORK_ORDER') return 'Confirm work order';
		if (action.operation === 'RESERVE_SPARE_PART') return 'Confirm reservation';
		return 'Confirm update';
	});

	const rows = $derived.by(() => {
		const p = action.payload;
		const items: { label: string; value: string; mono?: boolean }[] = [];
		items.push({ label: 'Asset', value: String(p.equipment_id ?? 'INV-BLR-04'), mono: true });
		if (p.fault_code) items.push({ label: 'Fault', value: `${String(p.fault_code)} Overvoltage`, mono: false });
		if (p.part_sku) {
			const qty = Number(p.quantity ?? 1);
			items.push({ label: 'Spare part', value: `${qty}× ${String(p.part_sku)} · Pune Store`, mono: true });
			items.push({ label: 'Estimated cost', value: '₹18,400', mono: true });
		} else if (action.operation === 'CREATE_WORK_ORDER') {
			items.push({ label: 'Spare part', value: '1× SKU-IGBT-402 · Pune Store', mono: true });
			items.push({ label: 'Estimated cost', value: '₹14,200', mono: true });
		}
		if (p.ticket_number) items.push({ label: 'Ticket', value: String(p.ticket_number), mono: true });
		if (p.priority) items.push({ label: 'Priority', value: String(p.priority), mono: false });
		return items;
	});

	const ringDash = 2 * Math.PI * 13;
	const ringOffset = $derived(ringDash * (1 - secondsLeft / (action.expires_in_sec || 30)));
</script>

<div class="fixed inset-0 z-50 flex items-end justify-center bg-[var(--dim)] p-3 sm:items-center" role="alertdialog" aria-label={title}>
	<div class="tk-surface w-full max-w-lg overflow-hidden rounded-2xl">
		<div class="h-1 w-full bg-[var(--warn)]"></div>

		<div class="space-y-4 p-5">
			<div class="flex items-center justify-between gap-3">
				<div class="flex items-center gap-3">
					<div class="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--warn-tint)] text-[var(--warn)]">
						<ShieldCheck size={19} strokeWidth={1.8} />
					</div>
					<div>
						<h3 class="text-[18px] font-medium text-[var(--ink)]">{title}</h3>
						<p class="text-[14px] text-[var(--muted)]">{action.summary}</p>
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
							stroke="var(--warn)"
							stroke-width="2.5"
							stroke-dasharray={ringDash}
							stroke-dashoffset={ringOffset}
							stroke-linecap="round"
						/>
					</svg>
					<span class="font-mono-code absolute text-[13px] font-medium text-[var(--ink)]">{secondsLeft}</span>
				</div>
			</div>

			<div class="divide-y divide-[var(--hairline)] border-y border-[var(--hairline)]">
				{#each rows as row}
					<div class="flex items-center justify-between py-2.5 text-[15px]">
						<span class="text-[var(--muted)]">{row.label}</span>
						<span class={row.mono ? 'font-mono-code font-medium text-[var(--ink)]' : 'font-medium text-[var(--ink)]'}>
							{row.value}
						</span>
					</div>
				{/each}
			</div>

			<div class="flex items-center gap-2 text-[14px] text-[var(--muted)]">
				<Mic size={15} strokeWidth={1.8} class="shrink-0 text-[var(--accent)]" />
				<span>Say <strong class="font-medium text-[var(--ink)]">"Haan, confirm karo"</strong> or select {buttonLabel.toLowerCase()}.</span>
			</div>

			<div class="flex gap-3 pt-1">
				<button
					type="button"
					onclick={onCancel}
					class="tk-btn h-14 flex-1 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface-alt)] text-[16px] font-medium text-[var(--ink)]"
				>
					Cancel
				</button>
				<button
					type="button"
					onclick={onConfirm}
					class="tk-btn h-14 flex-[1.5] rounded-xl bg-[var(--accent)] text-[16px] font-medium text-[var(--accent-ink)]"
				>
					{buttonLabel}
				</button>
			</div>
		</div>
	</div>
</div>
