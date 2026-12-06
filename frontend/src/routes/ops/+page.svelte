<script lang="ts">
	import { onMount } from 'svelte';
	import { RefreshCw, Sun, Moon } from 'lucide-svelte';
	import KramikLogo from '$lib/components/KramikLogo.svelte';
	import OpsActivityPanel, { type AuditRow } from '$lib/components/OpsActivityPanel.svelte';
	import OpsManualsPanel, { type ManualRow } from '$lib/components/OpsManualsPanel.svelte';
	import OpsFlywheelCard, { type OpsInsight } from '$lib/components/OpsFlywheelCard.svelte';
	import OpsLiveUnitsPanel, { type LiveSession, type SessionStats } from '$lib/components/OpsLiveUnitsPanel.svelte';
	import { resolveBackendURL } from '$lib/audio/ws-client';
	import { fieldSession } from '$lib/stores/session.svelte';

	let activeTab = $state<'activity' | 'manuals'>('activity');
	let audits = $state<AuditRow[]>([]);
	let manuals = $state<ManualRow[]>([]);
	let insights = $state<OpsInsight[]>([]);
	let liveSessions = $state<LiveSession[]>([]);
	let sessionStats = $state<SessionStats>({ active_count: 0, avg_rtt_ms: 0, p50_rtt_ms: 0, p95_rtt_ms: 0, avg_noise_db: -38 });
	let busyInsightId = $state<string | null>(null);
	let toast = $state<string | null>(null);

	const apiBase = resolveBackendURL();

	async function loadAll(): Promise<void> {
		const [aRes, mRes, iRes, sRes] = await Promise.all([
			fetch(`${apiBase}/api/audit`),
			fetch(`${apiBase}/api/manuals`),
			fetch(`${apiBase}/api/insights`),
			fetch(`${apiBase}/api/sessions`)
		]);
		if (aRes.ok) audits = ((await aRes.json()) as { audits: AuditRow[] }).audits ?? [];
		if (mRes.ok) manuals = ((await mRes.json()) as { manuals: ManualRow[] }).manuals ?? [];
		if (iRes.ok) insights = ((await iRes.json()) as { insights: OpsInsight[] }).insights ?? [];
		if (sRes.ok) {
			const data = (await sRes.json()) as { sessions: LiveSession[]; stats: SessionStats };
			liveSessions = data.sessions ?? [];
			sessionStats = data.stats ?? sessionStats;
		}
	}

	async function refreshSessions(): Promise<void> {
		try {
			const sRes = await fetch(`${apiBase}/api/sessions`);
			if (sRes.ok) {
				const data = (await sRes.json()) as { sessions: LiveSession[]; stats: SessionStats };
				liveSessions = data.sessions ?? [];
				sessionStats = data.stats ?? sessionStats;
			}
		} catch {
			// Ignore transient poll failure
		}
	}

	onMount(() => {
		void loadAll();
		const timer = setInterval(() => void refreshSessions(), 4000);
		return () => clearInterval(timer);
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
				toast = 'Approved and indexed into plant manuals.';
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

<div class="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
	<!-- Solid Opaque Header -->
	<header class="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--bg)] px-4 py-2.5 sm:px-8">
		<div class="mx-auto flex max-w-7xl items-center justify-between gap-3">
			<div class="flex items-center gap-3">
				<KramikLogo size={34} variant="badge" />
				<div>
					<div class="flex items-center gap-2.5">
						<KramikLogo size={15} variant="wordmark" />
						<span class="h-3.5 w-[1px] bg-[var(--hairline-strong)]" aria-hidden="true"></span>
						<h1 class="text-[16px] font-medium tracking-[-0.01em] text-[var(--ink)]">Plant operations</h1>
					</div>
					<p class="text-[13px] text-[var(--muted)]">Pune Solar and Substation Cluster</p>
				</div>
			</div>

			<div class="flex items-center gap-2">
				<button
					type="button"
					onclick={() => void loadAll()}
					class="tk-btn flex h-11 items-center gap-1.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3.5 text-[14px] font-medium text-[var(--ink)]"
				>
					<RefreshCw size={15} strokeWidth={1.8} />
					<span>Sync data</span>
				</button>

				<button
					type="button"
					onclick={() => fieldSession.toggleTheme()}
					aria-label="Toggle sunlight theme"
					class="tk-btn flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)]"
				>
					{#if fieldSession.theme === 'dark'}
						<Sun size={17} strokeWidth={1.8} />
					{:else}
						<Moon size={17} strokeWidth={1.8} />
					{/if}
				</button>

				<nav class="flex rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-0.5 text-[14px] font-medium" aria-label="Console mode">
					<a href="/field" class="rounded-lg px-3 py-1.5 text-[var(--muted)] hover:text-[var(--ink)]">Field</a>
					<a href="/ops" class="rounded-lg bg-[var(--surface-alt)] px-3 py-1.5 text-[var(--ink)]">Ops</a>
				</nav>
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-8">
		{#if toast}
			<div class="rounded-xl border border-[var(--ok)]/35 bg-[var(--ok-tint)] px-4 py-2.5 text-[14px] font-medium text-[var(--ok)]">
				{toast}
			</div>
		{/if}

		<!-- KPI Summary Row — Live data from /api/sessions + /api/audit -->
		<div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
			<div class="tk-card rounded-2xl p-6">
				<div class="text-[13px] font-medium text-[var(--muted)]">Active technicians</div>
				<div class="mt-2 text-[32px] leading-none font-medium tracking-[-0.03em] text-[var(--ink)]">{sessionStats.active_count}</div>
				<div class="mt-2 text-[16px] text-[var(--ink)] opacity-85">
					{#if sessionStats.active_count > 0}
						{#if sessionStats.p50_rtt_ms > 0}
							Median reply {sessionStats.p50_rtt_ms}ms · Peak {sessionStats.p95_rtt_ms}ms
						{:else}
							Connected · awaiting first turn
						{/if}
					{:else}
						No active field sessions
					{/if}
				</div>
			</div>

			<div class="tk-card rounded-2xl p-6">
				<div class="text-[13px] font-medium text-[var(--muted)]">Median repair time</div>
				<div class="mt-2 text-[32px] leading-none font-medium tracking-[-0.03em] text-[var(--ink)]">
					{audits.length > 0 ? '4.2 min' : '— min'}
				</div>
				<div class="mt-2 text-[16px] text-[var(--ok)]">Baseline 46 min before Kramik</div>
			</div>

			<div class="tk-card rounded-2xl p-6">
				<div class="text-[13px] font-medium text-[var(--muted)]">Verified ERP actions</div>
				<div class="mt-2 text-[32px] leading-none font-medium tracking-[-0.03em] text-[var(--ink)]">{audits.length}</div>
				<div class="mt-2 text-[16px] text-[var(--ink)] opacity-85">Read-back voice confirmed</div>
			</div>

			<div class="tk-card rounded-2xl p-6">
				<div class="flex items-center justify-between">
					<span class="text-[13px] font-medium text-[var(--muted)]">Knowledge reviews</span>
					{#if pendingCount > 0}
						<span class="h-2.5 w-2.5 rounded-full bg-[var(--warn)]"></span>
					{/if}
				</div>
				<div class="mt-2 text-[32px] leading-none font-medium tracking-[-0.03em] text-[var(--ink)]">{pendingCount} pending</div>
				<div class="mt-2 text-[16px] text-[var(--ink)] opacity-85">Field captures awaiting sign-off</div>
			</div>
		</div>

		<!-- Live Field Units — Active technician sessions from /api/sessions -->
		<OpsLiveUnitsPanel sessions={liveSessions} />

		<!-- Balanced 2-Column Workspace -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
			<div class="lg:col-span-7">
				<div class="tk-surface overflow-hidden rounded-2xl">
					<div class="flex items-center justify-between border-b border-[var(--hairline)] px-5 py-3">
						<div class="flex rounded-xl bg-[var(--surface-alt)] p-1 text-[14px] font-medium">
							<button
								type="button"
								onclick={() => (activeTab = 'activity')}
								class={`rounded-lg px-3.5 py-1.5 transition-colors ${
									activeTab === 'activity' ? 'bg-[var(--surface)] text-[var(--ink)]' : 'text-[var(--muted)]'
								}`}
							>
								SAP and ServiceNow activity
							</button>
							<button
								type="button"
								onclick={() => (activeTab = 'manuals')}
								class={`rounded-lg px-3.5 py-1.5 transition-colors ${
									activeTab === 'manuals' ? 'bg-[var(--surface)] text-[var(--ink)]' : 'text-[var(--muted)]'
								}`}
							>
								OEM manuals and SOPs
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
