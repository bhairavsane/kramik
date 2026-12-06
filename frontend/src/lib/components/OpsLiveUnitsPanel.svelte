<script lang="ts">
	import { Radio } from 'lucide-svelte';
	import { getUIStrings } from '$lib/stores/i18n';
	import { fieldSession } from '$lib/stores/session.svelte';

	const t = $derived(getUIStrings(fieldSession.language));

	export interface LiveSession {
		session_id: string;
		tenant_id: string;
		technician_id: string;
		rtt_ms: number;
		noise_db: number;
		pinecone_ms: number;
		pending_gate: boolean;
		connected_at: string;
		last_activity: string;
	}

	export interface SessionStats {
		active_count: number;
		avg_rtt_ms: number;
		p50_rtt_ms: number;
		p95_rtt_ms: number;
		avg_noise_db: number;
	}

	interface Props {
		sessions: LiveSession[];
	}
	let { sessions }: Props = $props();
</script>

{#if sessions.length > 0}
	<div class="tk-surface overflow-hidden rounded-2xl">
		<div class="flex items-center gap-2 border-b border-[var(--hairline)] px-5 py-3">
			<Radio size={15} strokeWidth={1.8} class="text-[var(--ok)]" />
			<span class="text-[14px] font-medium text-[var(--ink)]">{t.liveFieldUnits}</span>
			<span class="rounded-full bg-[var(--ok-tint)] px-2 py-0.5 text-[12px] font-medium text-[var(--ok)]">
				{sessions.length} {t.onlineLabel}
			</span>
		</div>
		<div class="divide-y divide-[var(--hairline)]">
			{#each sessions as s (s.session_id)}
				<div class="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
					<div class="flex items-center gap-3">
						<span class={`h-2 w-2 shrink-0 rounded-full ${s.pending_gate ? 'bg-[var(--warn)]' : 'bg-[var(--ok)]'}`}></span>
						<div class="min-w-0 truncate">
							<span class="text-[14px] font-medium text-[var(--ink)]">{s.technician_id}</span>
							<span class="ml-2 text-[13px] text-[var(--muted)]">{s.tenant_id}</span>
						</div>
					</div>
					<div class="flex flex-wrap items-center gap-x-4 gap-y-1 pl-5 text-[12.5px] text-[var(--muted)] sm:pl-0 sm:text-[13px]">
						<span>{s.rtt_ms > 0 ? `${t.replyLabel} ${s.rtt_ms}ms` : t.readyLabel}</span>
						<span>{t.floorNoiseLabel} {s.noise_db} dB</span>
						{#if s.pending_gate}
							<span class="rounded bg-[var(--warn-tint)] px-2 py-0.5 text-[12px] font-medium text-[var(--warn)]">{t.awaitingSignOffBadge}</span>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</div>
{/if}
