<script lang="ts">
	import { onMount } from 'svelte';
	import { Camera, Mic, MicOff, Terminal, Activity, Power } from 'lucide-svelte';
	import KramikLogo from '$lib/components/KramikLogo.svelte';
	import Oscilloscope from '$lib/components/Oscilloscope.svelte';
	import TelemetryCard from '$lib/components/TelemetryCard.svelte';
	import ReadBackGate from '$lib/components/ReadBackGate.svelte';
	import CitationBadge from '$lib/components/CitationBadge.svelte';
	import CameraSnapModal from '$lib/components/CameraSnapModal.svelte';
	import ScenarioDrawer from '$lib/components/ScenarioDrawer.svelte';
	import { fieldSession } from '$lib/stores/session.svelte';
	import type { FieldScenario } from '$lib/stores/scenarios';

	let cameraOpen = $state(false);
	let scenarioOpen = $state(false);
	let feedEl: HTMLElement | undefined = $state();

	onMount(() => {
		fieldSession.connectWS();
	});

	$effect(() => {
		const count = fieldSession.messages.length;
		if (count > 0 && feedEl) {
			feedEl.scrollTop = feedEl.scrollHeight;
		}
	});

	const micStatusLabel = $derived.by(() => {
		if (!fieldSession.liveActive) return 'TAP TO START VOICE SESSION';
		if (fieldSession.phase === 'SPEAKING') return 'AI SPEAKING — INTERRUPT ANYTIME';
		if (fieldSession.phase === 'BARGE_IN') return 'BARGE-IN DETECTED — LISTENING';
		if (fieldSession.muted) return 'MIC MUTED — TAP TO RESUME';
		return 'LISTENING — SPEAK HINGLISH';
	});

	function runScenario(sc: FieldScenario): void {
		if (sc.caption) {
			const canvas = document.createElement('canvas');
			canvas.width = 640;
			canvas.height = 480;
			const ctx = canvas.getContext('2d');
			if (ctx) {
				ctx.fillStyle = '#141923';
				ctx.fillRect(0, 0, 640, 480);
				ctx.fillStyle = '#EF4444';
				ctx.beginPath();
				ctx.arc(140, 220, 28, 0, Math.PI * 2);
				ctx.fill();
				ctx.fillStyle = '#FFB020';
				ctx.font = 'bold 26px monospace';
				ctx.fillText('ABB PVS-100 // LED 3x BLINK', 195, 228);
			}
			const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
			fieldSession.sendVisionSnapshot(dataUrl.split(',')[1] ?? '', sc.caption, dataUrl);
			return;
		}
		fieldSession.sendTextPrompt(sc.hinglishPrompt);
	}
</script>

<div class="mx-auto flex h-dvh max-w-3xl flex-col bg-[#0B0E14]">
	<!-- Top Status Rail (48px) -->
	<header class="flex h-12 shrink-0 items-center justify-between border-b border-[#242E3F] bg-[#121721] px-3">
		<div class="flex items-center gap-2.5">
			<KramikLogo size={28} />
			<div>
				<div class="font-display text-xs font-bold text-[#F1F5F9]">KRAMIK FIELD</div>
				<div class="font-mono-tech text-[10px] text-[#00E5C3]">
					{fieldSession.connected ? `ONLINE · ${fieldSession.mode.toUpperCase()}` : 'CONNECTING...'}
				</div>
			</div>
		</div>

		<div class="flex items-center gap-2">
			<select
				bind:value={fieldSession.siteId}
				aria-label="Active Plant Site"
				class="font-mono-tech rounded-[4px] border border-[#242E3F] bg-[#080A0F] px-2 py-1 text-[11px] text-[#F1F5F9]"
			>
				<option value="plant-pune-02">PLANT-PUNE-02</option>
				<option value="plant-blr-04">PLANT-BLR-04</option>
				<option value="plant-chn-09">PLANT-CHN-09</option>
			</select>
			<a
				href="/ops"
				class="font-display flex items-center gap-1 rounded-[4px] border border-[#242E3F] bg-[#19202E] px-2.5 py-1.5 text-[11px] font-semibold text-[#94A3B8] hover:border-[#00E5C3] hover:text-[#00E5C3]"
			>
				<Activity size={13} strokeWidth={1.75} />
				OPS
			</a>
		</div>
	</header>

	<!-- Acoustic Oscilloscope Strip (88px) -->
	<div class="shrink-0 px-3 pt-2.5">
		<Oscilloscope
			analyser={fieldSession.getAnalyser()}
			phase={fieldSession.phase}
			rttMs={fieldSession.rttMs}
			pineconeMs={fieldSession.pineconeMs}
			noiseDb={fieldSession.noiseDb}
		/>
	</div>

	<!-- Live Conversation & Diagnostic Feed -->
	<main bind:this={feedEl} class="flex-1 space-y-3 overflow-y-auto px-3 py-3">
		{#if fieldSession.lastError}
			<div class="rounded-[4px] border border-[#FFB020]/50 bg-[#FFB020]/10 px-3 py-2 text-xs text-[#FFB020]">
				{fieldSession.lastError}
			</div>
		{/if}

		{#if fieldSession.messages.length === 0}
			<TelemetryCard className="p-4">
				<div class="font-mono-tech text-[11px] text-[#00E5C3]">SUBSTATION CO-PILOT READY // TECH-104</div>
				<p class="mt-1 text-sm text-[#94A3B8]">
					Tap the <span class="text-[#00E5C3] font-semibold">Mic Trigger</span> to speak Hinglish hands-free, snap a fault photo, or open <span class="text-[#FFB020] font-semibold">DEMO</span> for 1-tap industrial diagnostics & SAP Read-Back Gate testing.
				</p>
			</TelemetryCard>
		{/if}

		{#each fieldSession.messages as msg (msg.id)}
			{#if msg.role === 'user'}
				<div class="flex justify-end">
					<div class="max-w-[85%] rounded-[4px] border border-[#242E3F] border-r-2 border-r-[#FFB020] bg-[#19202E] px-3.5 py-2.5">
						<div class="font-mono-tech mb-0.5 flex items-center justify-between gap-3 text-[10px] text-[#FFB020]">
							<span>TECH-104</span>
							<span class="text-[#64748B]">{msg.timestamp}</span>
						</div>
						{#if msg.imagePreview}
							<img src={msg.imagePreview} alt="Snapped component" class="mb-2 h-28 w-auto rounded-[3px] border border-[#364663]" />
						{/if}
						<p class="text-sm text-[#F1F5F9]">{msg.text}</p>
					</div>
				</div>
			{:else if msg.role === 'system'}
				<div class="flex justify-center">
					<span class="font-mono-tech rounded-[4px] border border-[#00E5C3]/40 bg-[#00E5C3]/10 px-3 py-1 text-[11px] font-semibold text-[#00E5C3]">
						{msg.text}
					</span>
				</div>
			{:else}
				<div class="flex justify-start">
					<div class="max-w-[92%] rounded-[4px] border border-[#242E3F] border-l-2 border-l-[#00E5C3] bg-[#121721] px-3.5 py-2.5">
						<div class="font-mono-tech mb-0.5 flex items-center justify-between gap-3 text-[10px] text-[#00E5C3]">
							<span>KRAMIK AI</span>
							<span class="text-[#64748B]">{msg.timestamp}</span>
						</div>
						<p class="text-sm text-[#F1F5F9]">{msg.text}</p>
						{#if msg.citations && msg.citations.length > 0}
							<CitationBadge citations={msg.citations} />
						{/if}
					</div>
				</div>
			{/if}
		{/each}

		{#if fieldSession.pendingGate}
			<ReadBackGate
				action={fieldSession.pendingGate}
				onConfirm={() => fieldSession.decideGate('CONFIRMED')}
				onAbort={() => fieldSession.decideGate('ABORTED')}
			/>
		{/if}
	</main>

	<!-- Sticky Bottom Tactile Dock (116px) -->
	<footer class="shrink-0 border-t border-[#242E3F] bg-[#121721] px-3 py-3">
		<div class="flex items-center gap-2.5">
			<button
				type="button"
				onclick={() => (cameraOpen = true)}
				class="flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-[4px] border border-[#364663] bg-[#19202E] text-[#F1F5F9] transition-transform hover:border-[#00E5C3] active:translate-y-[2px]"
			>
				<Camera size={22} strokeWidth={1.75} class="text-[#00E5C3]" />
				<span class="font-display text-[10px] font-bold">SNAP</span>
			</button>

			<button
				type="button"
				onclick={() => void fieldSession.toggleLiveSession()}
				class={`flex h-[76px] flex-1 items-center justify-center gap-2.5 rounded-[4px] border px-3 transition-transform active:translate-y-[2px] ${
					fieldSession.liveActive && !fieldSession.muted
						? 'border-[#00E5C3] bg-[#00E5C3] text-[#051B16]'
						: fieldSession.muted
							? 'border-[#EF4444] bg-[#EF4444]/15 text-[#EF4444]'
							: 'border-[#00E5C3]/70 bg-[#00E5C3]/15 text-[#00E5C3]'
				}`}
			>
				{#if fieldSession.muted}
					<MicOff size={22} strokeWidth={2} />
				{:else}
					<Mic size={22} strokeWidth={2} />
				{/if}
				<span class="font-display text-xs font-bold tracking-wider sm:text-sm">{micStatusLabel}</span>
			</button>

			{#if fieldSession.liveActive}
				<button
					type="button"
					onclick={() => void fieldSession.stopSession()}
					aria-label="End live session"
					class="flex h-[72px] w-[52px] shrink-0 items-center justify-center rounded-[4px] border border-[#EF4444]/60 bg-[#EF4444]/15 text-[#EF4444] active:translate-y-[2px]"
				>
					<Power size={20} strokeWidth={1.75} />
				</button>
			{/if}

			<button
				type="button"
				onclick={() => (scenarioOpen = true)}
				class="flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-[4px] border border-[#FFB020]/60 bg-[#FFB020]/12 text-[#FFB020] transition-transform hover:border-[#FFB020] active:translate-y-[2px]"
			>
				<Terminal size={22} strokeWidth={1.75} />
				<span class="font-display text-[10px] font-bold">DEMO</span>
			</button>
		</div>
	</footer>
</div>

<CameraSnapModal
	open={cameraOpen}
	onClose={() => (cameraOpen = false)}
	onCapture={(b64, cap, url) => fieldSession.sendVisionSnapshot(b64, cap, url)}
/>

<ScenarioDrawer
	open={scenarioOpen}
	onClose={() => (scenarioOpen = false)}
	onTriggerScenario={runScenario}
	onSendText={(t) => fieldSession.sendTextPrompt(t)}
/>
