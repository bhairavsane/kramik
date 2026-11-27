<script lang="ts">
	import { onMount } from 'svelte';
	import { Radio, RefreshCw } from 'lucide-svelte';
	import KramikLogo from '$lib/components/KramikLogo.svelte';
	import TelemetryCard from '$lib/components/TelemetryCard.svelte';
	import OpsAuditAndManuals, { type AuditRow, type ManualRow } from '$lib/components/OpsAuditAndManuals.svelte';
	import OpsFlywheelQueue, { type OpsInsight } from '$lib/components/OpsFlywheelQueue.svelte';
	import { resolveBackendURL } from '$lib/audio/ws-client';

	interface HealthInfo {
		pinecone_backend: string;
		erp_mode: string;
		store_backend: string;
		gemini_configured: boolean;
	}

	let audits = $state<AuditRow[]>([]);
	let manuals = $state<ManualRow[]>([]);
	let insights = $state<OpsInsight[]>([]);
	let health = $state<HealthInfo | null>(null);
	let busyInsightId = $state<string | null>(null);

	const apiBase = resolveBackendURL();

	async function loadAll(): Promise<void> {
		const [hRes, aRes, mRes, iRes] = await Promise.all([
			fetch(`${apiBase}/api/health`),
			fetch(`${apiBase}/api/audit`),
			fetch(`${apiBase}/api/manuals`),
			fetch(`${apiBase}/api/insights`)
		]);
		if (hRes.ok) health = (await hRes.json()) as HealthInfo;
		if (aRes.ok) audits = ((await aRes.json()) as { audits: AuditRow[] }).audits ?? [];
		if (mRes.ok) manuals = ((await mRes.json()) as { manuals: ManualRow[] }).manuals ?? [];
		if (iRes.ok) insights = ((await iRes.json()) as { insights: OpsInsight[] }).insights ?? [];
	}

	onMount(() => {
		void loadAll();
	});

	async function decideInsight(id: string, action: 'approve' | 'discard'): Promise<void> {
		busyInsightId = id;
		try {
			await fetch(`${apiBase}/api/insights/${id}/${action}`, { method: 'POST' });
			await loadAll();
		} finally {
			busyInsightId = null;
		}
	}
</script>

<div class="min-h-screen bg-[#0B0E14] text-[#F1F5F9]">
	<header class="flex h-14 items-center justify-between border-b border-[#242E3F] bg-[#121721] px-4 lg:px-6">
		<div class="flex items-center gap-3">
			<KramikLogo size={30} />
			<div>
				<h1 class="font-display text-sm font-bold">KRAMIK OPS // PLANT SUPERVISOR COMMAND</h1>
				<div class="font-mono-tech text-[10px] text-[#94A3B8]">
					SAP-PM: {health?.erp_mode?.toUpperCase() ?? 'SANDBOX'} · RAG: {health?.pinecone_backend?.toUpperCase() ?? '...'} · STORE: {health?.store_backend?.toUpperCase() ?? '...'}
				</div>
			</div>
		</div>

		<div class="flex items-center gap-2">
			<button type="button" onclick={() => void loadAll()} class="font-display flex items-center gap-1.5 rounded-[4px] border border-[#242E3F] bg-[#19202E] px-3 py-1.5 text-xs font-semibold text-[#94A3B8] hover:text-white">
				<RefreshCw size={13} strokeWidth={1.75} />
				REFRESH
			</button>
			<a href="/field" class="font-display flex items-center gap-1.5 rounded-[4px] bg-[#00E5C3] px-3.5 py-1.5 text-xs font-bold text-[#051B16]">
				<Radio size={13} strokeWidth={2} />
				FIELD CONSOLE
			</a>
		</div>
	</header>

	<main class="mx-auto max-w-7xl space-y-4 p-4 lg:p-6">
		<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
			<TelemetryCard className="p-3.5">
				<div class="font-mono-tech text-[10px] text-[#64748B]">ACTIVE FIELD SESSIONS</div>
				<div class="font-mono-tech mt-1 text-2xl font-semibold text-[#00E5C3]">12</div>
				<div class="font-mono-tech text-[10px] text-[#94A3B8]">PUNE · BLR · CHN</div>
			</TelemetryCard>
			<TelemetryCard className="p-3.5">
				<div class="font-mono-tech text-[10px] text-[#64748B]">AVG RESOLUTION MTTR</div>
				<div class="font-mono-tech mt-1 text-2xl font-semibold text-[#F1F5F9]">4.2m <span class="text-xs text-[#00E5C3]">vs 46m</span></div>
				<div class="font-mono-tech text-[10px] text-[#94A3B8]">-90.8% DOWNTIME DELTA</div>
			</TelemetryCard>
			<TelemetryCard className="p-3.5">
				<div class="font-mono-tech text-[10px] text-[#64748B]">SAP / SNOW ACTIONS</div>
				<div class="font-mono-tech mt-1 text-2xl font-semibold text-[#3B82F6]">{audits.length}</div>
				<div class="font-mono-tech text-[10px] text-[#94A3B8]">100% READ-BACK GATED</div>
			</TelemetryCard>
			<TelemetryCard className="p-3.5">
				<div class="font-mono-tech text-[10px] text-[#64748B]">PENDING FLYWHEEL CAPTURES</div>
				<div class="font-mono-tech mt-1 text-2xl font-semibold text-[#FFB020]">
					{insights.filter((i) => i.status === 'PENDING_REVIEW').length}
				</div>
				<div class="font-mono-tech text-[10px] text-[#94A3B8]">AWAITING SIGN-OFF</div>
			</TelemetryCard>
		</div>

		<div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
			<div class="lg:col-span-7">
				<OpsAuditAndManuals {audits} {manuals} {apiBase} onUploaded={loadAll} />
			</div>
			<div class="lg:col-span-5">
				<OpsFlywheelQueue
					{insights}
					busyId={busyInsightId}
					onApprove={(id) => void decideInsight(id, 'approve')}
					onDiscard={(id) => void decideInsight(id, 'discard')}
				/>
			</div>
		</div>
	</main>
</div>
