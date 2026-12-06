<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { ChevronDown, Languages, Maximize2, Minimize2, Sun, Moon, WifiOff, Zap, X } from 'lucide-svelte';
	import BioOrganism from '$lib/components/BioOrganism.svelte';
	import FieldMessageCard from '$lib/components/FieldMessageCard.svelte';
	import FieldComposerDock from '$lib/components/FieldComposerDock.svelte';
	import ReadBackSheet from '$lib/components/ReadBackSheet.svelte';
	import CameraSnapModal from '$lib/components/CameraSnapModal.svelte';
	import DemoScenariosSheet from '$lib/components/DemoScenariosSheet.svelte';
	import { type QuickStartCard } from '$lib/stores/scenarios';
	import { getUIStrings, LANGUAGE_OPTIONS } from '$lib/stores/i18n';
	import { isFullscreenActive, subscribeFullscreenChange, toggleFullscreen } from '$lib/utils/fullscreen';
	import { fieldSession, PLANT_SITES } from '$lib/stores/session.svelte';

	let cameraOpen = $state(false);
	let scenariosOpen = $state(false);
	let siteMenuOpen = $state(false);
	let langMenuOpen = $state(false);
	let isFullscreen = $state(false);
	let feedEl: HTMLElement | undefined = $state();
	let liveVideoStream = $state<MediaStream | null>(null);
	let liveVideoEl: HTMLVideoElement | undefined = $state();
	let videoTimer: ReturnType<typeof setInterval> | null = null;

	onMount(() => {
		fieldSession.connectWS();
		isFullscreen = isFullscreenActive();
		return subscribeFullscreenChange((active) => {
			isFullscreen = active;
		});
	});

	onDestroy(() => {
		stopLiveVideo();
	});

	$effect(() => {
		if (liveVideoEl && liveVideoStream) {
			liveVideoEl.srcObject = liveVideoStream;
		}
	});

	function startLiveVideo(stream: MediaStream): void {
		stopLiveVideo();
		liveVideoStream = stream;
		const canvas = document.createElement('canvas');
		canvas.width = 768;
		canvas.height = 576;
		const ctx = canvas.getContext('2d');
		videoTimer = setInterval(() => {
			if (!liveVideoEl || liveVideoEl.videoWidth === 0 || !ctx) return;
			ctx.drawImage(liveVideoEl, 0, 0, 768, 576);
			const b64 = canvas.toDataURL('image/jpeg', 0.7).split(',')[1] ?? '';
			fieldSession.sendLiveVideoFrame(b64);
		}, 1000);
	}

	function stopLiveVideo(): void {
		if (videoTimer) {
			clearInterval(videoTimer);
			videoTimer = null;
		}
		if (liveVideoStream) {
			for (const t of liveVideoStream.getTracks()) t.stop();
			liveVideoStream = null;
		}
	}

	$effect(() => {
		const lastText = fieldSession.messages.at(-1)?.text;
		if ((fieldSession.messages.length > 0 || lastText) && feedEl) {
			feedEl.scrollTop = feedEl.scrollHeight;
		}
	});

	const currentSiteLabel = $derived(
		PLANT_SITES.find((s) => s.id === fieldSession.siteId)?.label ?? 'Pune Plant 02'
	);

	const t = $derived(getUIStrings(fieldSession.language));
	const currentLangLabel = $derived(
		LANGUAGE_OPTIONS.find((l) => l.id === fieldSession.language)?.shortLabel ?? 'Hinglish'
	);

	const headlinePrompt = $derived.by(() => {
		switch (fieldSession.organismState) {
			case 'listening':
				return t.listeningPrompt;
			case 'thinking':
				return t.thinkingPrompt;
			case 'responding':
				return t.respondingPrompt;
			case 'interrupted':
				return t.interruptedPrompt;
			default:
				return t.idlePrompt;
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

<div class={`field-canvas-bg flex flex-col justify-between overflow-hidden text-[var(--ink)] ${isFullscreen ? 'fixed inset-0 z-50 h-dvh w-screen' : 'relative h-dvh'}`}>
	<!-- Minimal Borderless Top Utility Bar -->
	<header class="z-30 flex h-12 shrink-0 items-center justify-between gap-2 px-3 pt-2 sm:px-8">
		<div class="relative flex min-w-0 items-center gap-2">
			<button
				type="button"
				onclick={() => (siteMenuOpen = !siteMenuOpen)}
				class="flex h-8 max-w-[132px] items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface)]/65 px-2.5 text-[12px] font-medium text-[var(--ink)] backdrop-blur-md transition-colors hover:border-[var(--hairline-strong)] sm:max-w-none sm:gap-2 sm:px-3 sm:text-[12.5px]"
			>
				<span class={`h-1.5 w-1.5 shrink-0 rounded-full ${fieldSession.connected ? 'bg-[var(--accent)]' : 'bg-[var(--warn)]'}`}></span>
				<span class="truncate">{currentSiteLabel}</span>
				<ChevronDown size={13} strokeWidth={1.8} class="shrink-0 text-[var(--muted)]" />
			</button>

			{#if siteMenuOpen}
				<div class="tk-surface absolute top-10 left-0 z-40 w-48 overflow-hidden rounded-2xl p-1 shadow-xl backdrop-blur-xl">
					{#each PLANT_SITES as site}
						<button
							type="button"
							onclick={() => {
								fieldSession.siteId = site.id;
								siteMenuOpen = false;
							}}
							class={`flex h-9 w-full items-center rounded-xl px-3 text-left text-[13px] font-medium ${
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

		<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
			<div class="relative">
				<button
					type="button"
					onclick={() => (langMenuOpen = !langMenuOpen)}
					aria-label="Select language"
					class="flex h-8 items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)]/65 px-2 text-[12px] font-medium text-[var(--ink)] backdrop-blur-md transition-colors hover:border-[var(--hairline-strong)] sm:gap-1.5 sm:px-3 sm:text-[12.5px]"
				>
					<Languages size={13} strokeWidth={1.8} class="text-[var(--accent)]" />
					<span class="hidden sm:inline">{currentLangLabel}</span>
					<ChevronDown size={12} strokeWidth={1.8} class="text-[var(--muted)]" />
				</button>

				{#if langMenuOpen}
					<div class="tk-surface absolute top-10 right-0 z-40 w-44 overflow-hidden rounded-2xl p-1 shadow-xl backdrop-blur-xl">
						{#each LANGUAGE_OPTIONS as lang}
							<button
								type="button"
								onclick={() => {
									fieldSession.setLanguage(lang.id);
									langMenuOpen = false;
								}}
								class={`flex h-9 w-full items-center rounded-xl px-3 text-left text-[13px] font-medium ${
									fieldSession.language === lang.id
										? 'bg-[var(--accent-tint)] text-[var(--accent-ice)]'
										: 'text-[var(--ink)] hover:bg-[var(--surface-alt)]'
								}`}
							>
								<span>{lang.label}</span>
							</button>
						{/each}
					</div>
				{/if}
			</div>

			<button
				type="button"
				onclick={() => (scenariosOpen = true)}
				aria-label="Open quick scenarios"
				class="flex h-8 w-8 items-center justify-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface)]/65 text-[12.5px] font-medium text-[var(--muted)] backdrop-blur-md transition-colors hover:text-[var(--ink)] sm:w-auto sm:px-3"
			>
				<Zap size={13} strokeWidth={1.8} class="text-[var(--accent)]" />
				<span class="hidden sm:inline">{t.scenarios}</span>
			</button>

			<button
				type="button"
				onclick={() => void toggleFullscreen(isFullscreen).then((next) => (isFullscreen = next))}
				aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
				class="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface)]/65 text-[var(--muted)] backdrop-blur-md transition-colors hover:text-[var(--ink)]"
			>
				{#if isFullscreen}
					<Minimize2 size={14} strokeWidth={1.8} />
				{:else}
					<Maximize2 size={14} strokeWidth={1.8} />
				{/if}
			</button>

			<button
				type="button"
				onclick={() => fieldSession.toggleTheme()}
				aria-label="Toggle theme"
				class="hidden h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface)]/65 text-[var(--muted)] backdrop-blur-md transition-colors hover:text-[var(--ink)] sm:flex"
			>
				{#if fieldSession.theme === 'dark'}
					<Sun size={14} strokeWidth={1.8} />
				{:else}
					<Moon size={14} strokeWidth={1.8} />
				{/if}
			</button>

			<nav class="flex items-center rounded-full border border-[var(--hairline)] bg-[var(--surface)]/65 p-0.5 text-[12.5px] font-medium backdrop-blur-md" aria-label="Console mode">
				<a href="/field" class="rounded-full bg-[var(--surface-alt)] px-2.5 py-0.5 text-[var(--ink)]">{t.fieldTab}</a>
				<a href="/ops" class="rounded-full px-2.5 py-0.5 text-[var(--muted)] hover:text-[var(--ink)]">{t.opsTab}</a>
			</nav>
		</div>
	</header>

	{#if fieldSession.hasConnectedOnce && !fieldSession.connected}
		<div class="flex justify-center px-4 pt-1">
			<div class="inline-flex items-center gap-2 rounded-full bg-[var(--warn-tint)] px-3 py-1 text-[12.5px] text-[var(--warn)] backdrop-blur-md">
				<WifiOff size={13} strokeWidth={1.8} />
				<span>{t.offlineCache}</span>
			</div>
		</div>
	{/if}

	<!-- Unified Greeting & Conversational Stream -->
	<main
		bind:this={feedEl}
		class="mx-auto flex w-full max-w-xl flex-1 flex-col overflow-y-auto px-6 pt-4 pb-2 sm:px-8"
	>
		<!-- Editorial Top-Left Greeting (Reference Pattern: "Hello Alex / Can I help you?") -->
		<div class="mb-6 shrink-0 select-none">
			<p class="text-[24px] leading-tight font-light tracking-[-0.02em] text-[var(--ink)]/80 sm:text-[28px]">
				{t.hello}, {fieldSession.techId}
			</p>
			<h1 class="mt-0.5 text-[27px] leading-tight font-normal tracking-[-0.025em] text-[var(--ink)] sm:text-[32px]">
				{headlinePrompt}
			</h1>
		</div>

		{#if fieldSession.lastError}
			<div class="mb-4 rounded-2xl bg-[var(--warn-tint)] px-4 py-2.5 text-[13.5px] text-[var(--warn)]">
				{fieldSession.lastError}
			</div>
		{/if}

		{#if fieldSession.messages.length > 0}
			<!-- Floating Chat Bubbles Stream -->
			<div class="space-y-4 pb-2">
				{#each fieldSession.messages as msg (msg.id)}
					<FieldMessageCard {msg} />
				{/each}

				{#if fieldSession.organismState === 'thinking' && !(fieldSession.messages.at(-1)?.role === 'agent' && fieldSession.messages.at(-1)?.streaming)}
					<!-- Reference-Style Compact "..." Left Pill Bubble -->
					<div class="flex justify-start" aria-label="Kramik AI is responding">
						<div class="field-bubble-ai inline-flex items-center gap-1.5 rounded-full px-5 py-3.5">
							<span class="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--ink)] [animation-delay:-0.24s]"></span>
							<span class="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--ink)] [animation-delay:-0.12s]"></span>
							<span class="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--ink)]"></span>
						</div>
					</div>
				{/if}
			</div>
		{/if}
	</main>

	<!-- Sound-Reactive Multi-Strand Harmonic Waveform (Positioned Above Mic Orb) -->
	<section class="shrink-0 px-4" aria-label="Voice activity waveform">
		<BioOrganism
			state={fieldSession.organismState}
			getAudioMetrics={() => fieldSession.readAudioMetrics()}
			hasLiveTTS={() => fieldSession.hasLiveTTSAudio()}
			theme={fieldSession.theme}
			compact={fieldSession.messages.length > 0}
		/>
	</section>

	<!-- Concentric Halo Microphone Dock -->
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
	onStartLiveVideo={startLiveVideo}
/>

{#if liveVideoStream}
	<div class="fixed right-4 bottom-28 z-30 w-36 overflow-hidden rounded-2xl border border-[var(--accent)]/50 bg-[var(--surface)] shadow-2xl sm:right-6">
		<video bind:this={liveVideoEl} autoplay playsinline muted class="aspect-[4/3] w-full object-cover"></video>
		<div class="flex items-center justify-between px-2.5 py-1 text-[11px] font-medium text-[var(--ink)]">
			<span class="flex items-center gap-1.5">
				<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--danger)]"></span>
				LIVE CAM
			</span>
			<button type="button" onclick={stopLiveVideo} aria-label="Stop live video" class="text-[var(--muted)] hover:text-[var(--ink)]">
				<X size={13} strokeWidth={2} />
			</button>
		</div>
	</div>
{/if}

<DemoScenariosSheet
	open={scenariosOpen}
	onClose={() => (scenariosOpen = false)}
	onSelectCard={handleQuickCard}
	onSendText={(t) => fieldSession.sendTextPrompt(t)}
/>
