<script lang="ts">
	import { ShieldAlert, CheckCircle2 } from 'lucide-svelte';
	import KramikLogo from './KramikLogo.svelte';
	import CitationSheet from './CitationSheet.svelte';
	import type { TranscriptMessage } from '$lib/stores/session.svelte';

	interface Props {
		msg: TranscriptMessage;
	}
	let { msg }: Props = $props();

	let showTelemetry = $state(false);
</script>

{#if msg.role === 'user'}
	<div class="flex justify-end">
		<div class="max-w-[82%] rounded-2xl rounded-br-md bg-[var(--surface-pill)] px-4 py-3 text-[16px] text-[var(--ink)]">
			{#if msg.imagePreview}
				<img src={msg.imagePreview} alt="Snapped equipment" class="mb-2.5 max-h-36 w-auto rounded-xl border border-[var(--hairline)]" />
			{/if}
			<p class="leading-relaxed">{msg.text}</p>
		</div>
	</div>
{:else if msg.role === 'system'}
	<div class="flex justify-center py-1">
		<div class="inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--green-tint)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--apple-green)]">
			<CheckCircle2 size={15} strokeWidth={2} />
			<span class="font-mono-code">{msg.text}</span>
		</div>
	</div>
{:else}
	<div class="flex items-start gap-3">
		<div class="mt-0.5 shrink-0">
			<KramikLogo size={28} />
		</div>

		<div class="min-w-0 flex-1 space-y-2.5">
			{#if msg.parsed?.safetyCallout}
				<div class="flex items-center gap-2.5 rounded-2xl bg-[var(--amber-tint)] px-3.5 py-2.5 text-[14px] font-medium text-[var(--apple-amber)]">
					<ShieldAlert size={17} strokeWidth={1.9} class="shrink-0" />
					<span>{msg.parsed.safetyCallout}</span>
				</div>
			{/if}

			<div class="text-[16px] leading-relaxed text-[var(--ink)]">
				<p>{msg.parsed?.summary ?? msg.text}</p>
			</div>

			{#if msg.parsed && msg.parsed.steps.length > 0}
				<ol class="space-y-2">
					{#each msg.parsed.steps as step, idx}
						<li class="apple-surface flex items-start gap-3 rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug text-[var(--ink)]">
							<span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[12px] font-semibold text-[var(--gemini-blue)]">
								{idx + 1}
							</span>
							<span class="pt-0.5">{step}</span>
						</li>
					{/each}
				</ol>
			{/if}

			{#if msg.parsed?.followUp}
				<p class="text-[15px] font-medium text-[var(--ink-secondary)]">{msg.parsed.followUp}</p>
			{/if}

			{#if msg.citations && msg.citations.length > 0}
				<CitationSheet citations={msg.citations} />
			{/if}

			{#if msg.latencyMs}
				<div class="flex items-center gap-2 pt-0.5">
					<button
						type="button"
						onclick={() => (showTelemetry = !showTelemetry)}
						class="rounded-full px-2 py-0.5 text-[12px] text-[var(--ink-muted)] hover:bg-[var(--surface-pill)] hover:text-[var(--ink-secondary)]"
					>
						{msg.latencyMs} ms
					</button>
					{#if showTelemetry}
						<span class="text-[12px] text-[var(--ink-muted)]">
							Turn {msg.latencyMs} ms · Retrieval {msg.pineconeMs ?? 1} ms
						</span>
					{/if}
				</div>
			{/if}
		</div>
	</div>
{/if}
