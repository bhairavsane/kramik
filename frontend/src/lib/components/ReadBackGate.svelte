<script lang="ts">
	import { onMount } from 'svelte';
	import { ShieldAlert, Check, X } from 'lucide-svelte';
	import type { PendingGateAction } from '$lib/stores/session.svelte';

	interface Props {
		action: PendingGateAction;
		onConfirm: () => void;
		onAbort: () => void;
	}
	let { action, onConfirm, onAbort }: Props = $props();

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
			if (e.key === 'Escape') onAbort();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
</script>

<div class="overflow-hidden rounded-[4px] border-2 border-[#FFB020] bg-[#19202E]" role="alertdialog" aria-label="Safety Interlock Confirmation">
	<div class="hazard-stripe-amber flex items-center justify-between px-3 py-2">
		<div class="flex items-center gap-2">
			<span class="h-2.5 w-2.5 animate-pulse rounded-full bg-[#FFB020]"></span>
			<ShieldAlert size={16} strokeWidth={1.75} class="text-[#FFB020]" />
			<span class="font-display text-xs font-bold text-[#FFB020]">
				SAFETY INTERLOCK // VOICE CONFIRMATION REQUIRED
			</span>
		</div>
		<span class="font-mono-tech rounded-[3px] bg-[#0B0E14] px-2 py-0.5 text-xs font-semibold text-[#FFB020]">
			TTL {secondsLeft}s
		</span>
	</div>

	<div class="space-y-3 p-3.5">
		<div class="grid grid-cols-2 gap-2 text-xs">
			<div class="recessed-well px-2.5 py-1.5">
				<div class="font-mono-tech text-[10px] text-[#64748B]">SYSTEM</div>
				<div class="font-mono-tech font-semibold text-[#F1F5F9]">{action.system}</div>
			</div>
			<div class="recessed-well px-2.5 py-1.5">
				<div class="font-mono-tech text-[10px] text-[#64748B]">OPERATION</div>
				<div class="font-mono-tech font-semibold text-[#FFB020]">{action.operation}</div>
			</div>
		</div>

		<p class="text-sm font-medium text-[#F1F5F9]">{action.summary}</p>

		<div class="recessed-well font-mono-tech overflow-x-auto px-2.5 py-2 text-[11px] text-[#94A3B8]">
			{JSON.stringify(action.payload)}
		</div>

		<div class="flex gap-2.5 pt-1">
			<button
				type="button"
				onclick={onConfirm}
				class="font-display flex h-[64px] flex-[65] items-center justify-center gap-2 rounded-[4px] bg-[#00E5C3] px-3 text-sm font-bold text-[#051B16] transition-transform active:translate-y-[2px]"
			>
				<Check size={18} strokeWidth={2} />
				CONFIRM ACTION [SAY "HAAN"]
			</button>
			<button
				type="button"
				onclick={onAbort}
				class="font-display flex h-[64px] flex-[35] items-center justify-center gap-1.5 rounded-[4px] border border-[#EF4444] bg-[#EF4444]/15 px-3 text-sm font-bold text-[#EF4444] transition-transform active:translate-y-[2px]"
			>
				<X size={18} strokeWidth={2} />
				ABORT [ESC]
			</button>
		</div>
	</div>
</div>
