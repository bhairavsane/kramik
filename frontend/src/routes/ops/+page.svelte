<script lang="ts">
	import { onMount } from 'svelte';
	import { RefreshCw, Sun, Moon } from 'lucide-svelte';
	import KramikLogo from '$lib/components/KramikLogo.svelte';
	import OpsActivityPanel, { type AuditRow } from '$lib/components/OpsActivityPanel.svelte';
	import OpsManualsPanel, { type ManualRow } from '$lib/components/OpsManualsPanel.svelte';
	import OpsFlywheelCard, { type OpsInsight } from '$lib/components/OpsFlywheelCard.svelte';
	import { resolveBackendURL } from '$lib/audio/ws-client';
	import { fieldSession } from '$lib/stores/session.svelte';

	let activeTab = $state<'activity' | 'manuals'>('activity');
	let audits = $state<AuditRow[]>([]);
	let manuals = $state<ManualRow[]>([]);
	let insights = $state<OpsInsight[]>([]);
	let busyInsightId = $state<string | null>(null);
	let toast = $state<string | null>(null);

	const apiBase = resolveBackendURL();

	async function loadAll(): Promise<void> {
		const [aRes, mRes, iRes] = await Promise.all([
			fetch(`${apiBase}/api/audit`),
			fetch(`${apiBase}/api/manuals`),
			fetch(`${apiBase}/api/insights`)
		]);
		if (aRes.ok) audits = ((await aRes.json()) as { audits: AuditRow[] }).audits ?? [];
		if (mRes.ok) manuals = ((await mRes.json()) as { manuals: ManualRow[] }).manuals ?? [];
		if (iRes.ok) insights = ((await iRes.json()) as { insights: OpsInsight[] }).insights ?? [];
	}

	onMount(() => {
		void loadAll();
	});

	async function approveInsight(id: string, editedSteps: string): Promise<void> {
		busyInsightId = id;
		try {
			const res = await fetch(`${apiBase}/api/insights/${id}/approve`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ resolution_steps: editedSteps })
			});
			if (res.ok) {
				toast = 'Approved and published to fleet knowledge base.';
				setTimeout(() => (toast = null), 3500);
			}
			await loadAll();
		} finally {
			busyInsightId = null;
		}
	}

	async function dismissInsight(id: string): Promise<void> {
		busyInsightId = id;
		try {
			await fetch(`${apiBase}/api/insights/${id}/discard`, { method: 'POST' });
			await loadAll();
		} finally {
			busyInsightId = null;
		}
	}

	const pendingCount = $derived(insights.filter((i) => i.status === 'PENDING_REVIEW').length);
</script>

<div class="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
	<!-- Clean Executive Header -->
	<header class="apple-chrome sticky top-0 z-30 border-b border-[var(--hairline)] px-4 py-3 sm:px-8">
		<div class="mx-auto flex max-w-7xl items-center justify-between gap-3">
			<div class="flex items-center gap-3">
				<KramikLogo size={34} />
				<div>
					<h1 class="text-[18px] font-semibold tracking-tight text-[var(--ink)]">Plant Operations</h1>
					<p class="text-[13px] text-[var(--ink-secondary)]">Pune Solar & Substation Cluster · Live Sync</p>
				</div>
			</div>

			<div class="flex items-center gap-2.5">
				<button
					type="button"
					onclick={() => void loadAll()}
					class="apple-ease flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-pill)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--ink)]"
				>
					<RefreshCw size={14} strokeWidth={1.8} />
					<span>Sync</span>
				</button>

				<button
					type="button"
					onclick={() => fieldSession.toggleTheme()}
					aria-label="Toggle Outdoor Sunlight Mode"
					class="apple-ease flex h-9 w-9 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface-pill)] text-[var(--ink)]"
				>
					{#if fieldSession.theme === 'dark'}
						<Sun size={16} strokeWidth={1.8} />
					{:else}
						<Moon size={16} strokeWidth={1.8} />
					{/if}
				</button>

				<nav class="flex rounded-full border border-[var(--hairline)] bg-[var(--surface-pill)] p-0.5 text-[13px] font-medium" aria-label="Console mode">
					<a href="/field" class="rounded-full px-3 py-1 text-[var(--ink-secondary)] hover:text-[var(--ink)]">Field</a>
					<a href="/ops" class="rounded-full bg-[var(--surface)] px-3 py-1 text-[var(--ink)] shadow-xs">Ops</a>
				</nav>
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-8">
		{#if toast}
			<div class="rounded-2xl bg-[var(--green-tint)] px-4 py-2.5 text-[14px] font-medium text-[var(--apple-green)]">
				{toast}
			</div>
		{/if}

		<!-- Apple Health-Style KPI Summary Cards -->
		<div class="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
			<div class="apple-surface rounded-3xl p-5">
				<div class="text-[13px] font-medium text-[var(--ink-secondary)]">Active Technicians</div>
				<div class="mt-2 text-[32px] leading-none font-bold tracking-tight text-[var(--ink)]">12</div>
				<div class="mt-2 text-[13px] text-[var(--ink-muted)]">Pune · Bengaluru · Chennai</div>
			</div>

			<div class="apple-surface rounded-3xl p-5">
				<div class="text-[13px] font-medium text-[var(--ink-secondary)]">Avg Fix Time (MTTR)</div>
				<div class="mt-2 text-[32px] leading-none font-bold tracking-tight text-[var(--ink)]">4.2 min</div>
				<div class="mt-2 text-[13px] text-[var(--apple-green)]">Down from 46 min · -91%</div>
			</div>

			<div class="apple-surface rounded-3xl p-5">
				<div class="text-[13px] font-medium text-[var(--ink-secondary)]">Verified ERP Actions</div>
				<div class="mt-2 text-[32px] leading-none font-bold tracking-tight text-[var(--ink)]">{audits.length}</div>
				<div class="mt-2 text-[13px] text-[var(--ink-muted)]">100% voice read-back verified</div>
			</div>

			<div class="apple-surface rounded-3xl p-5">
				<div class="flex items-center justify-between">
					<span class="text-[13px] font-medium text-[var(--ink-secondary)]">Knowledge Reviews</span>
					{#if pendingCount > 0}
						<span class="h-2.5 w-2.5 rounded-full bg-[var(--apple-amber)]"></span>
					{/if}
				</div>
				<div class="mt-2 text-[32px] leading-none font-bold tracking-tight text-[var(--ink)]">{pendingCount} Pending</div>
				<div class="mt-2 text-[13px] text-[var(--ink-muted)]">Field notes awaiting sign-off</div>
			</div>
		</div>

		<!-- Balanced 2-Column Workspace (62% Left / 38% Right) -->
		<div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
			<div class="lg:col-span-7">
				<div class="apple-surface overflow-hidden rounded-3xl">
					<div class="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-3">
						<div class="flex rounded-full bg-[var(--surface-pill)] p-1 text-[13px] font-medium">
							<button
								type="button"
								onclick={() => (activeTab = 'activity')}
								class={`apple-ease rounded-full px-3.5 py-1.5 ${
									activeTab === 'activity' ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs' : 'text-[var(--ink-secondary)]'
								}`}
							>
								SAP & ServiceNow Activity
							</button>
							<button
								type="button"
								onclick={() => (activeTab = 'manuals')}
								class={`apple-ease rounded-full px-3.5 py-1.5 ${
									activeTab === 'manuals' ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs' : 'text-[var(--ink-secondary)]'
								}`}
							>
								OEM Manuals & SOPs
							</button>
						</div>
					</div>

					{#if activeTab === 'activity'}
						<OpsActivityPanel {audits} />
					{:else}
						<OpsManualsPanel {manuals} {apiBase} onUploaded={loadAll} />
					{/if}
				</div>
			</div>

			<div class="lg:col-span-5">
				<OpsFlywheelCard
					{insights}
					busyId={busyInsightId}
					onApprove={(id, steps) => void approveInsight(id, steps)}
					onDismiss={(id) => void dismissInsight(id)}
				/>
			</div>
		</div>
	</main>
</div>
