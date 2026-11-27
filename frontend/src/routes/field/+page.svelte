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

<div class="flex h-dvh flex-col bg-[var(--canvas)] text-[var(--ink)]">
	<!-- Minimalist Translucent Top Bar (56px) -->
	<header class="apple-chrome z-30 flex h-14 shrink-0 items-center justify-between border-b border-[var(--hairline)] px-3.5 sm:px-6">
		<div class="relative flex items-center gap-2.5">
			<KramikLogo size={30} />

			<button
				type="button"
				onclick={() => (siteMenuOpen = !siteMenuOpen)}
				class="apple-ease flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface-pill)] px-3 py-1.5 text-[13px] font-medium text-[var(--ink)]"
			>
				<span class={`h-2 w-2 rounded-full ${fieldSession.connected ? 'bg-[var(--apple-green)]' : 'bg-[var(--apple-amber)]'}`}></span>
				<span class="max-w-[110px] truncate sm:max-w-none">{currentSiteLabel}</span>
				<ChevronDown size={14} strokeWidth={1.8} class="text-[var(--ink-secondary)]" />
			</button>

			{#if siteMenuOpen}
				<div class="apple-surface absolute top-11 left-9 z-40 w-48 overflow-hidden rounded-2xl p-1 shadow-xl">
					{#each PLANT_SITES as site}
						<button
							type="button"
							onclick={() => {
								fieldSession.siteId = site.id;
								siteMenuOpen = false;
							}}
							class={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] font-medium ${
								fieldSession.siteId === site.id
									? 'bg-[var(--gemini-blue)]/15 text-[var(--gemini-blue)]'
									: 'text-[var(--ink)] hover:bg-[var(--surface-pill)]'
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
				<a href="/field" class="rounded-full bg-[var(--surface)] px-3 py-1 text-[var(--ink)] shadow-xs">Field</a>
				<a href="/ops" class="rounded-full px-3 py-1 text-[var(--ink-secondary)] hover:text-[var(--ink)]">Ops</a>
			</nav>
		</div>
	</header>

	<!-- Offline / Weak-Signal Banner -->
	{#if fieldSession.hasConnectedOnce && !fieldSession.connected}
		<div class="flex justify-center px-4 pt-2.5">
			<div class="inline-flex items-center gap-2 rounded-full bg-[var(--amber-tint)] px-3.5 py-1 text-[13px] font-medium text-[var(--apple-amber)]">
				<WifiOff size={14} strokeWidth={1.8} />
				<span>Reconnecting... Active repair steps saved offline</span>
			</div>
		</div>
	{/if}

	<!-- Main Conversational Canvas -->
	<main bind:this={feedEl} class="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 pt-5 pb-6">
		{#if fieldSession.lastError}
			<div class="mb-4 rounded-2xl bg-[var(--amber-tint)] px-4 py-2.5 text-[13px] text-[var(--apple-amber)]">
				{fieldSession.lastError}
			</div>
		{/if}

		{#if fieldSession.messages.length === 0}
			<div class="flex min-h-full flex-col items-center justify-center py-4 text-center">
				<GeminiVoiceOrb analyser={fieldSession.getAnalyser()} phase={fieldSession.phase} />

				<h1 class="mt-4 text-[28px] font-semibold tracking-tight text-[var(--ink)]">Namaste, Rakesh</h1>
				<p class="mt-1.5 max-w-md text-[16px] text-[var(--ink-secondary)]">
					Speak in Hinglish, snap a fault photo, or pick a quick check below.
				</p>

				<div class="mt-7 grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
					{#each QUICK_START_CARDS as card}
						<button
							type="button"
							onclick={() => handleQuickCard(card)}
							class="apple-surface apple-ease rounded-2xl p-4 hover:border-[var(--gemini-blue)] active:scale-[0.99]"
						>
							<div class="text-[15px] font-semibold text-[var(--ink)]">{card.title}</div>
							<div class="mt-0.5 text-[13px] text-[var(--ink-secondary)]">{card.subtitle}</div>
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
