<script lang="ts">
	import { onMount } from 'svelte';
	import { ChevronDown, Sun, Moon, WifiOff } from 'lucide-svelte';
	import KramikLogo from '$lib/components/KramikLogo.svelte';
	import GeminiVoiceOrb from '$lib/components/GeminiVoiceOrb.svelte';
	import FieldMessageCard from '$lib/components/FieldMessageCard.svelte';
	import FieldComposerDock from '$lib/components/FieldComposerDock.svelte';
	import ReadBackSheet from '$lib/components/ReadBackSheet.svelte';
	import CameraSnapModal from '$lib/components/CameraSnapModal.svelte';
	import DemoScenariosSheet from '$lib/components/DemoScenariosSheet.svelte';
	import { QUICK_START_CARDS, type QuickStartCard } from '$lib/stores/scenarios';
	import { fieldSession, PLANT_SITES } from '$lib/stores/session.svelte';

	let cameraOpen = $state(false);
	let scenariosOpen = $state(false);
	let siteMenuOpen = $state(false);
	let feedEl: HTMLElement | undefined = $state();

	onMount(() => {
		fieldSession.connectWS();
	});

	$effect(() => {
		if (fieldSession.messages.length > 0 && feedEl) {
			feedEl.scrollTop = feedEl.scrollHeight;
		}
	});

	const currentSiteLabel = $derived(
		PLANT_SITES.find((s) => s.id === fieldSession.siteId)?.label ?? 'Pune Plant 02'
	);

	function handleQuickCard(card: QuickStartCard): void {
		if (card.action === 'camera') {
			cameraOpen = true;
			return;
		}
		fieldSession.sendTextPrompt(card.prompt);
	}
</script>

<div class="flex h-dvh flex-col bg-[var(--bg)] text-[var(--ink)]">
	<!-- Solid Opaque Top Bar (56px) -->
	<header class="z-30 flex h-14 shrink-0 items-center justify-between border-b border-[var(--hairline)] bg-[var(--bg)] px-4 sm:px-6">
		<div class="relative flex items-center gap-2.5">
			<KramikLogo size={30} />

			<button
				type="button"
				onclick={() => (siteMenuOpen = !siteMenuOpen)}
				class="tk-btn flex h-11 items-center gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 text-[14px] font-medium text-[var(--ink)]"
			>
				<span class={`h-2 w-2 rounded-full ${fieldSession.connected ? 'bg-[var(--ok)]' : 'bg-[var(--warn)]'}`}></span>
				<span class="max-w-[110px] truncate sm:max-w-none">{currentSiteLabel}</span>
				<ChevronDown size={14} strokeWidth={1.8} class="text-[var(--muted)]" />
			</button>

			{#if siteMenuOpen}
				<div class="tk-surface absolute top-12 left-9 z-40 w-48 overflow-hidden rounded-xl p-1">
					{#each PLANT_SITES as site}
						<button
							type="button"
							onclick={() => {
								fieldSession.siteId = site.id;
								siteMenuOpen = false;
							}}
							class={`flex h-11 w-full items-center rounded-lg px-3 text-left text-[14px] font-medium ${
								fieldSession.siteId === site.id
									? 'bg-[var(--accent-tint)] text-[var(--accent)]'
									: 'text-[var(--ink)] hover:bg-[var(--surface-alt)]'
							}`}
						>
							<span>{site.label}</span>
						</button>
					{/each}
				</div>
			{/if}
		</div>

		<div class="flex items-center gap-2">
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
				<a href="/field" class="rounded-lg bg-[var(--surface-alt)] px-3 py-1.5 text-[var(--ink)]">Field</a>
				<a href="/ops" class="rounded-lg px-3 py-1.5 text-[var(--muted)] hover:text-[var(--ink)]">Ops</a>
			</nav>
		</div>
	</header>

	{#if fieldSession.hasConnectedOnce && !fieldSession.connected}
		<div class="flex justify-center px-4 pt-2.5">
			<div class="inline-flex items-center gap-2 rounded-lg border border-[var(--warn)]/35 bg-[var(--warn-tint)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--warn)]">
				<WifiOff size={14} strokeWidth={1.8} />
				<span>Reconnecting. Cached repair steps remain available offline.</span>
			</div>
		</div>
	{/if}

	<main bind:this={feedEl} class="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 pt-6 pb-6">
		{#if fieldSession.lastError}
			<div class="mb-4 rounded-xl border border-[var(--warn)]/35 bg-[var(--warn-tint)] px-4 py-2.5 text-[14px] text-[var(--warn)]">
				{fieldSession.lastError}
			</div>
		{/if}

		{#if fieldSession.messages.length === 0}
			<div class="flex min-h-full flex-col justify-center py-2">
				<div class="space-y-4">
					<GeminiVoiceOrb analyser={fieldSession.getAnalyser()} phase={fieldSession.phase} />

					<h1 class="text-[28px] leading-tight font-medium tracking-[-0.03em] text-[var(--ink)] sm:text-[34px]">
						Field diagnostic co-pilot for {currentSiteLabel}
					</h1>
					<p class="max-w-xl text-[16px] text-[var(--muted)]">
						Speak Hinglish or English to search ABB, Siemens, and Kirloskar manuals, inspect LEDs by camera, and verify SAP actions aloud.
					</p>
				</div>

				<div class="mt-6 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
					{#each QUICK_START_CARDS as card}
						<button
							type="button"
							onclick={() => handleQuickCard(card)}
							class="tk-card tk-card-link rounded-2xl p-6 text-left"
						>
							<div class="text-[18px] font-medium text-[var(--ink)]">{card.title}</div>
							<div class="mt-1.5 text-[16px] leading-snug text-[var(--ink)] opacity-85">{card.subtitle}</div>
						</button>
					{/each}
				</div>
			</div>
		{:else}
			<div class="space-y-5">
				{#each fieldSession.messages as msg (msg.id)}
					<FieldMessageCard {msg} />
				{/each}
			</div>
		{/if}
	</main>

	<FieldComposerDock
		onOpenCamera={() => (cameraOpen = true)}
		onOpenPresets={() => (scenariosOpen = true)}
	/>
</div>

{#if fieldSession.pendingGate}
	<ReadBackSheet
		action={fieldSession.pendingGate}
		onConfirm={() => fieldSession.decideGate('CONFIRMED')}
		onCancel={() => fieldSession.decideGate('ABORTED')}
	/>
{/if}

<CameraSnapModal
	open={cameraOpen}
	onClose={() => (cameraOpen = false)}
	onCapture={(b64, cap, url) => fieldSession.sendVisionSnapshot(b64, cap, url)}
/>

<DemoScenariosSheet
	open={scenariosOpen}
	onClose={() => (scenariosOpen = false)}
	onSelectCard={handleQuickCard}
	onSendText={(t) => fieldSession.sendTextPrompt(t)}
/>
