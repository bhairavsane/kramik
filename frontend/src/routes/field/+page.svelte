<script lang="ts">
	import { onMount } from 'svelte';
	import { ChevronDown, Sun, Moon, WifiOff } from 'lucide-svelte';
	import KramikLogo from '$lib/components/KramikLogo.svelte';
	import BioOrganism from '$lib/components/BioOrganism.svelte';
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
		const lastText = fieldSession.messages.at(-1)?.text;
		if ((fieldSession.messages.length > 0 || lastText) && feedEl) {
			feedEl.scrollTop = feedEl.scrollHeight;
		}
	});

	const currentSiteLabel = $derived(
		PLANT_SITES.find((s) => s.id === fieldSession.siteId)?.label ?? 'Pune Plant 02'
	);

	const stateStatusLine = $derived.by(() => {
		switch (fieldSession.organismState) {
			case 'listening':
				return 'Listening to floor audio';
			case 'thinking':
				return 'Propagating manual lookup';
			case 'responding':
				return 'Synthesizing field guidance';
			case 'interrupted':
				return 'Interrupted — listening';
			default:
				return 'Your plant intelligence, ready when you are.';
		}
	});

	function handleQuickCard(card: QuickStartCard): void {
		if (card.action === 'camera') {
			cameraOpen = true;
			return;
		}
		fieldSession.sendTextPrompt(card.prompt);
	}
</script>

<div class="flex h-dvh flex-col bg-[var(--bg)] text-[var(--ink)]">
	<!-- Zone 1: Compact Translucent Plant & Navigation Header (44px) -->
	<header
		class="z-30 flex h-11 shrink-0 items-center justify-between border-b border-[var(--hairline)] px-4 backdrop-blur-md sm:px-6"
		style="background-color: var(--header-bg);"
	>
		<div class="relative flex items-center gap-2">
			<a href="/field" class="flex items-center gap-2" aria-label="Kramik AI Field Console">
				<KramikLogo size={24} variant="badge" />
				<span class="hidden sm:inline-flex">
					<KramikLogo size={14} variant="wordmark" />
				</span>
			</a>
			<span class="hidden h-3.5 w-[1px] bg-[var(--hairline-strong)] sm:inline-block" aria-hidden="true"></span>

			<button
				type="button"
				onclick={() => (siteMenuOpen = !siteMenuOpen)}
				class="flex h-8 items-center gap-1.5 rounded-full px-2 text-[13px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface)]"
			>
				<span class={`h-1.5 w-1.5 rounded-full ${fieldSession.connected ? 'bg-[var(--accent)]' : 'bg-[var(--warn)]'}`}></span>
				<span class="max-w-[125px] truncate sm:max-w-none">{currentSiteLabel}</span>
				<ChevronDown size={13} strokeWidth={1.8} class="text-[var(--muted)]" />
			</button>

			{#if siteMenuOpen}
				<div class="tk-surface absolute top-9 left-7 z-40 w-48 overflow-hidden rounded-xl p-1">
					{#each PLANT_SITES as site}
						<button
							type="button"
							onclick={() => {
								fieldSession.siteId = site.id;
								siteMenuOpen = false;
							}}
							class={`flex h-10 w-full items-center rounded-lg px-3 text-left text-[13px] font-medium ${
								fieldSession.siteId === site.id
									? 'bg-[var(--accent-tint)] text-[var(--accent-ice)]'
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
				aria-label="Toggle theme"
				class="flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--ink)]"
			>
				{#if fieldSession.theme === 'dark'}
					<Sun size={15} strokeWidth={1.75} />
				{:else}
					<Moon size={15} strokeWidth={1.75} />
				{/if}
			</button>

			<nav class="flex items-center rounded-full bg-[var(--surface)] p-0.5 text-[13px] font-medium" aria-label="Console mode">
				<a href="/field" class="rounded-full bg-[var(--surface-alt)] px-2.5 py-0.5 text-[var(--ink)]">Field</a>
				<a href="/ops" class="rounded-full px-2.5 py-0.5 text-[var(--muted)] hover:text-[var(--ink)]">Ops</a>
			</nav>
		</div>
	</header>

	{#if fieldSession.hasConnectedOnce && !fieldSession.connected}
		<div class="flex justify-center px-4 pt-2">
			<div class="inline-flex items-center gap-2 rounded-full bg-[var(--warn-tint)] px-3 py-1 text-[13px] text-[var(--warn)]">
				<WifiOff size={13} strokeWidth={1.8} />
				<span>Reconnecting · Offline cache active</span>
			</div>
		</div>
	{/if}

	<!-- Zone 2 & Zone 3: Living Organism Hero + Minimal Status / Conversation + Compact Suggestions -->
	{#if fieldSession.messages.length === 0}
		<main class="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between overflow-y-auto px-2 pt-3 pb-3 sm:px-4">
			<div class="text-center">
				<div class="font-mono-code text-[11px] tracking-[0.14em] text-[var(--muted)] uppercase">
					Field Assistant · {currentSiteLabel}
				</div>
			</div>

			<!-- Central Living Organic Fluid Network (expansive asymmetric presence) -->
			<div class="flex flex-1 flex-col items-center justify-center">
				<BioOrganism
					state={fieldSession.organismState}
					getAudioMetrics={() => fieldSession.readAudioMetrics()}
					hasLiveTTS={() => fieldSession.hasLiveTTSAudio()}
					theme={fieldSession.theme}
				/>
				<p class="mt-1 px-4 text-center text-[13px] text-[var(--muted)]">{stateStatusLine}</p>
			</div>

			{#if fieldSession.lastError}
				<div class="mx-auto mb-2 max-w-xl rounded-xl bg-[var(--warn-tint)] px-3.5 py-2 text-center text-[13px] text-[var(--warn)]">
					{fieldSession.lastError}
				</div>
			{/if}

			<!-- Compact Contextual Suggestions -->
			<section aria-label="Diagnostics" class="mx-auto w-full max-w-2xl space-y-2 px-2 pt-2">
				<div class="font-mono-code px-1 text-[11px] tracking-[0.12em] text-[var(--muted)] uppercase">Diagnostics</div>
				<div class="flex gap-2 overflow-x-auto pb-1">
					{#each QUICK_START_CARDS as card}
						<button
							type="button"
							onclick={() => handleQuickCard(card)}
							class="tk-btn shrink-0 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-2 text-[13px] font-medium text-[var(--ink)] hover:border-[var(--accent)]"
						>
							{card.title}
						</button>
					{/each}
				</div>
			</section>
		</main>
	{:else}
		<!-- Active Conversation Mode: Living Organism Presence + Live Transcript Stream -->
		<section class="shrink-0 border-b border-[var(--hairline)] bg-[var(--bg)] px-2 pt-1 pb-2">
			<div class="mx-auto max-w-3xl">
				<BioOrganism
					state={fieldSession.organismState}
					getAudioMetrics={() => fieldSession.readAudioMetrics()}
					hasLiveTTS={() => fieldSession.hasLiveTTSAudio()}
					theme={fieldSession.theme}
					compact={true}
				/>
				<p class="text-center text-[13px] text-[var(--muted)]">{stateStatusLine}</p>
			</div>
		</section>

		<main bind:this={feedEl} class="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 pt-4 pb-4">
			{#if fieldSession.lastError}
				<div class="mb-3 rounded-xl bg-[var(--warn-tint)] px-3.5 py-2 text-[13px] text-[var(--warn)]">
					{fieldSession.lastError}
				</div>
			{/if}

			<div class="space-y-4">
				{#each fieldSession.messages as msg (msg.id)}
					<FieldMessageCard {msg} />
				{/each}

				{#if fieldSession.organismState === 'thinking' && !(fieldSession.messages.at(-1)?.role === 'agent' && fieldSession.messages.at(-1)?.streaming)}
					<div class="flex items-start gap-3" aria-label="Kramik AI is typing">
						<div class="mt-0.5 shrink-0">
							<KramikLogo size={28} />
						</div>
						<div class="flex items-center gap-1.5 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] px-4 py-3.5">
							<span class="h-2 w-2 animate-bounce rounded-full bg-[var(--accent)] [animation-delay:-0.25s]"></span>
							<span class="h-2 w-2 animate-bounce rounded-full bg-[var(--accent)] [animation-delay:-0.12s]"></span>
							<span class="h-2 w-2 animate-bounce rounded-full bg-[var(--accent)]"></span>
						</div>
					</div>
				{/if}
			</div>
		</main>
	{/if}

	<!-- Zone 4: Refined Circular Interaction Dock -->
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
