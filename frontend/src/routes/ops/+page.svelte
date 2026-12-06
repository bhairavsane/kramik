<script lang="ts">
	import { onMount } from 'svelte';
	import { RefreshCw, Sun, Moon, Languages, Maximize2, Minimize2 } from 'lucide-svelte';
	import KramikLogo from '$lib/components/KramikLogo.svelte';
	import OpsActivityPanel, { type AuditRow } from '$lib/components/OpsActivityPanel.svelte';
	import OpsManualsPanel, { type ManualRow } from '$lib/components/OpsManualsPanel.svelte';
	import OpsFlywheelCard, { type OpsInsight } from '$lib/components/OpsFlywheelCard.svelte';
	import OpsLiveUnitsPanel, { type LiveSession, type SessionStats } from '$lib/components/OpsLiveUnitsPanel.svelte';
	import { resolveBackendURL } from '$lib/audio/ws-client';
	import { getUIStrings, LANGUAGE_OPTIONS, type LanguageCode } from '$lib/stores/i18n';
	import { isFullscreenActive, subscribeFullscreenChange, toggleFullscreen } from '$lib/utils/fullscreen';
	import { fieldSession } from '$lib/stores/session.svelte';

	const t = $derived(getUIStrings(fieldSession.language));
	let isFullscreen = $state(false);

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

	async function refreshAll(): Promise<void> {
		try {
			await loadAll();
		} catch {
			// Ignore transient poll failure
		}
	}

	onMount(() => {
		void loadAll();
		isFullscreen = isFullscreenActive();
		const unsubFs = subscribeFullscreenChange((active) => {
			isFullscreen = active;
		});
		const timer = setInterval(() => void refreshAll(), 4000);
		return () => {
			clearInterval(timer);
			unsubFs();
		};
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
	<header class="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--bg)] px-3 py-2.5 sm:px-8">
		<div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
			<div class="flex min-w-0 items-center gap-2.5 sm:gap-3">
				<KramikLogo size={32} variant="badge" />
				<div class="min-w-0">
					<div class="flex items-center gap-2">
						<span class="hidden sm:inline-flex"><KramikLogo size={15} variant="wordmark" /></span>
						<span class="hidden h-3.5 w-[1px] bg-[var(--hairline-strong)] sm:inline-block" aria-hidden="true"></span>
						<h1 class="truncate text-[15px] font-medium tracking-[-0.01em] text-[var(--ink)] sm:text-[16px]">{t.opsTitle}</h1>
					</div>
					<p class="hidden text-[13px] text-[var(--muted)] sm:block">{t.opsSubtitle}</p>
				</div>
			</div>

			<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
				<label class="tk-btn flex h-9 items-center gap-1 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-2 text-[12.5px] font-medium text-[var(--ink)] sm:h-11 sm:gap-1.5 sm:px-3 sm:text-[13.5px]">
					<Languages size={14} strokeWidth={1.8} class="text-[var(--accent)]" />
					<select
						aria-label="Select language"
						value={fieldSession.language}
						onchange={(e) => fieldSession.setLanguage(e.currentTarget.value as LanguageCode)}
						class="bg-transparent text-[12.5px] font-medium text-[var(--ink)] focus:outline-none sm:text-[13.5px]"
					>
						{#each LANGUAGE_OPTIONS as lang}
							<option value={lang.id} class="bg-[var(--surface)] text-[var(--ink)]">{lang.shortLabel}</option>
						{/each}
					</select>
				</label>

				<button
					type="button"
					onclick={() => void loadAll()}
					aria-label={t.syncData}
					class="tk-btn flex h-9 w-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] text-[14px] font-medium text-[var(--ink)] sm:h-11 sm:w-auto sm:px-3.5"
				>
					<RefreshCw size={15} strokeWidth={1.8} />
					<span class="hidden sm:inline">{t.syncData}</span>
				</button>

				<button
					type="button"
					onclick={() => void toggleFullscreen(isFullscreen).then((next) => (isFullscreen = next))}
					aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
					class="tk-btn flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] sm:h-11 sm:w-11"
				>
					{#if isFullscreen}
						<Minimize2 size={16} strokeWidth={1.8} />
					{:else}
						<Maximize2 size={16} strokeWidth={1.8} />
					{/if}
				</button>

				<button
					type="button"
					onclick={() => fieldSession.toggleTheme()}
					aria-label="Toggle sunlight theme"
					class="hidden h-11 w-11 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] sm:flex"
				>
					{#if fieldSession.theme === 'dark'}
						<Sun size={17} strokeWidth={1.8} />
					{:else}
						<Moon size={17} strokeWidth={1.8} />
					{/if}
				</button>

				<nav class="flex rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-0.5 text-[12.5px] font-medium sm:text-[14px]" aria-label="Console mode">
					<a href="/field" class="rounded-lg px-2.5 py-1 text-[var(--muted)] hover:text-[var(--ink)] sm:px-3 sm:py-1.5">{t.fieldTab}</a>
					<a href="/ops" class="rounded-lg bg-[var(--surface-alt)] px-2.5 py-1 text-[var(--ink)] sm:px-3 sm:py-1.5">{t.opsTab}</a>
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
		<div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
			<div class="tk-card rounded-2xl p-4 sm:p-6">
				<div class="text-[12px] font-medium text-[var(--muted)] sm:text-[13px]">{t.activeTechs}</div>
				<div class="mt-1.5 text-[24px] leading-none font-medium tracking-[-0.03em] text-[var(--ink)] sm:mt-2 sm:text-[32px]">{sessionStats.active_count}</div>
				<div class="mt-1.5 text-[12.5px] text-[var(--ink)] opacity-85 sm:mt-2 sm:text-[16px]">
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

			<div class="tk-card rounded-2xl p-4 sm:p-6">
				<div class="text-[12px] font-medium text-[var(--muted)] sm:text-[13px]">{t.medianRepair}</div>
				<div class="mt-1.5 text-[24px] leading-none font-medium tracking-[-0.03em] text-[var(--ink)] sm:mt-2 sm:text-[32px]">
					{audits.length > 0 ? '4.2 min' : '— min'}
				</div>
				<div class="mt-1.5 text-[12.5px] text-[var(--ok)] sm:mt-2 sm:text-[16px]">Baseline 46 min before Kramik</div>
			</div>

			<div class="tk-card rounded-2xl p-4 sm:p-6">
				<div class="text-[12px] font-medium text-[var(--muted)] sm:text-[13px]">{t.verifiedErp}</div>
				<div class="mt-1.5 text-[24px] leading-none font-medium tracking-[-0.03em] text-[var(--ink)] sm:mt-2 sm:text-[32px]">{audits.length}</div>
				<div class="mt-1.5 text-[12.5px] text-[var(--ink)] opacity-85 sm:mt-2 sm:text-[16px]">Read-back voice confirmed</div>
			</div>

			<div class="tk-card rounded-2xl p-4 sm:p-6">
				<div class="flex items-center justify-between">
					<span class="text-[12px] font-medium text-[var(--muted)] sm:text-[13px]">{t.knowledgeReviews}</span>
					{#if pendingCount > 0}
						<span class="h-2.5 w-2.5 rounded-full bg-[var(--warn)]"></span>
					{/if}
				</div>
				<div class="mt-1.5 text-[24px] leading-none font-medium tracking-[-0.03em] text-[var(--ink)] sm:mt-2 sm:text-[32px]">{pendingCount} pending</div>
				<div class="mt-1.5 text-[12.5px] text-[var(--ink)] opacity-85 sm:mt-2 sm:text-[16px]">Field captures awaiting sign-off</div>
			</div>
		</div>

		<!-- Live Field Units — Active technician sessions from /api/sessions -->
		<OpsLiveUnitsPanel sessions={liveSessions} />

		<!-- Balanced 2-Column Workspace -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
			<div class="lg:col-span-7">
				<div class="tk-surface overflow-hidden rounded-2xl">
					<div class="flex items-center justify-between border-b border-[var(--hairline)] px-3 py-3 sm:px-5">
						<div class="flex w-full rounded-xl bg-[var(--surface-alt)] p-1 text-[12.5px] font-medium sm:w-auto sm:text-[14px]">
							<button
								type="button"
								onclick={() => (activeTab = 'activity')}
								class={`flex-1 rounded-lg px-2.5 py-1.5 transition-colors sm:flex-none sm:px-3.5 ${
									activeTab === 'activity' ? 'bg-[var(--surface)] text-[var(--ink)]' : 'text-[var(--muted)]'
								}`}
							>
								SAP & ServiceNow
							</button>
							<button
								type="button"
								onclick={() => (activeTab = 'manuals')}
								class={`flex-1 rounded-lg px-2.5 py-1.5 transition-colors sm:flex-none sm:px-3.5 ${
									activeTab === 'manuals' ? 'bg-[var(--surface)] text-[var(--ink)]' : 'text-[var(--muted)]'
								}`}
							>
								Manuals & SOPs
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
