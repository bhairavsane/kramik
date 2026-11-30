<script lang="ts">
	import { ShieldAlert, CheckCircle2 } from 'lucide-svelte';
	import KramikLogo from './KramikLogo.svelte';
	import CitationSheet from './CitationSheet.svelte';
	import type { TranscriptMessage } from '$lib/stores/session.svelte';

	interface Props {
		msg: TranscriptMessage;
	}
	let { msg }: Props = $props();
</script>

{#if msg.role === 'user'}
	<div class="flex justify-end">
		<div class="max-w-[84%] rounded-2xl rounded-br-sm border border-[var(--hairline)] bg-[var(--surface-alt)] px-4 py-3 text-[16px] text-[var(--ink)]">
			{#if msg.imagePreview}
				<img src={msg.imagePreview} alt="Captured plant component" class="mb-2.5 max-h-36 w-auto rounded-lg border border-[var(--hairline)]" />
			{/if}
			<p class="leading-relaxed">{msg.text}</p>
		</div>
	</div>
{:else if msg.role === 'system'}
	<div class="flex justify-center py-1">
		<div class="inline-flex items-center gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--ok-tint)] px-3.5 py-2 text-[14px] font-medium text-[var(--ok)]">
			<CheckCircle2 size={16} strokeWidth={1.8} />
			<span class="font-mono-code">{msg.text}</span>
		</div>
	</div>
{:else}
	<div class="flex items-start gap-3">
		<div class="mt-0.5 shrink-0">
			<KramikLogo size={28} />
		</div>

		<div class="min-w-0 flex-1 space-y-3">
			{#if msg.parsed?.safetyCallout}
				<div class="flex items-center gap-2.5 rounded-xl border border-[var(--warn)]/35 bg-[var(--warn-tint)] px-3.5 py-2.5 text-[14px] font-medium text-[var(--warn)]">
					<ShieldAlert size={17} strokeWidth={1.8} class="shrink-0" />
					<span>{msg.parsed.safetyCallout}</span>
				</div>
			{/if}

			<div class="text-[16px] leading-relaxed text-[var(--ink)]">
				<p>
					{msg.parsed?.summary ?? msg.text}{#if msg.streaming && (!msg.parsed || (msg.parsed.steps.length === 0 && !msg.parsed.followUp))}<span class="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-[var(--accent)] align-middle" aria-hidden="true"></span>{/if}
				</p>
			</div>

			{#if msg.parsed && msg.parsed.steps.length > 0}
				<ol class="tk-surface divide-y divide-[var(--hairline)] overflow-hidden rounded-xl">
					{#each msg.parsed.steps as step, idx}
						<li class="flex items-start gap-3 px-4 py-3 text-[16px] leading-snug text-[var(--ink)]">
							<span class="font-mono-code mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--surface-alt)] text-[13px] font-medium text-[var(--accent)]">
								{idx + 1}
							</span>
							<span>
								{step}{#if msg.streaming && !msg.parsed.followUp && idx === msg.parsed.steps.length - 1}<span class="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-[var(--accent)] align-middle" aria-hidden="true"></span>{/if}
							</span>
						</li>
					{/each}
				</ol>
			{/if}

			{#if msg.parsed?.followUp}
				<p class="text-[15px] font-medium text-[var(--muted)]">
					{msg.parsed.followUp}{#if msg.streaming}<span class="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-[var(--accent)] align-middle" aria-hidden="true"></span>{/if}
				</p>
			{/if}

			{#if msg.citations && msg.citations.length > 0}
				<CitationSheet citations={msg.citations} />
			{/if}

			{#if !msg.streaming && msg.latencyMs}
				<div class="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[12px] text-[var(--muted)]">
					<span class="rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-2 py-0.5 text-[var(--accent-ice)]">
						TURN {msg.latencyMs}ms
					</span>
					<span class="rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-2 py-0.5">
						PINECONE {msg.pineconeMs ?? 1}ms
					</span>
				</div>
			{/if}
		</div>
	</div>
{/if}
