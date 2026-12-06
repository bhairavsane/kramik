<script lang="ts">
	import { ShieldAlert, CheckCircle2 } from 'lucide-svelte';
	import CitationSheet from './CitationSheet.svelte';
	import type { TranscriptMessage } from '$lib/stores/session.svelte';

	interface Props {
		msg: TranscriptMessage;
	}
	let { msg }: Props = $props();
</script>

{#if msg.role === 'user'}
	<div class="flex justify-end pl-10">
		<div class="field-bubble-user max-w-[82%] rounded-[26px] rounded-br-[8px] px-5 py-3.5 text-[15.5px] leading-snug sm:max-w-[75%]">
			{#if msg.imagePreview}
				<img
					src={msg.imagePreview}
					alt="Captured plant equipment"
					class="mb-2.5 max-h-36 w-auto rounded-2xl object-cover"
				/>
			{/if}
			<p class="font-normal tracking-[-0.01em]">{msg.text}</p>
		</div>
	</div>
{:else if msg.role === 'system'}
	<div class="flex justify-center py-1">
		<div class="inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--ok-tint)] px-4 py-1.5 text-[13px] font-medium text-[var(--ok)] backdrop-blur-md">
			<CheckCircle2 size={14} strokeWidth={2} />
			<span>{msg.text}</span>
		</div>
	</div>
{:else}
	<div class="flex justify-start pr-6">
		<div class="field-bubble-ai max-w-[92%] space-y-3 rounded-[26px] rounded-bl-[8px] px-5 py-4 sm:max-w-[84%]">
			{#if msg.parsed?.safetyCallout}
				<div class="flex items-center gap-2 rounded-2xl bg-[var(--warn-tint)] px-3.5 py-2 text-[13.5px] font-medium text-[var(--warn)]">
					<ShieldAlert size={15} strokeWidth={1.9} class="shrink-0" />
					<span>{msg.parsed.safetyCallout}</span>
				</div>
			{/if}

			<div class="text-[15.5px] leading-relaxed">
				<p>
					{msg.parsed?.summary ?? msg.text}{#if msg.streaming && (!msg.parsed || (msg.parsed.steps.length === 0 && !msg.parsed.followUp))}<span class="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-full bg-[var(--accent)] align-middle" aria-hidden="true"></span>{/if}
				</p>
			</div>

			{#if msg.parsed && msg.parsed.steps.length > 0}
				<ol class="space-y-2 border-t border-[var(--hairline)] pt-2.5">
					{#each msg.parsed.steps as step, idx}
						<li class="flex items-start gap-2.5 text-[14.5px] leading-snug">
							<span class="font-mono-code mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-tint)] text-[11.5px] font-medium text-[var(--accent)]">
								{idx + 1}
							</span>
							<span class="opacity-95">
								{step}{#if msg.streaming && !msg.parsed.followUp && idx === msg.parsed.steps.length - 1}<span class="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-full bg-[var(--accent)] align-middle" aria-hidden="true"></span>{/if}
							</span>
						</li>
					{/each}
				</ol>
			{/if}

			{#if msg.parsed?.followUp}
				<p class="text-[14px] text-[var(--muted)]">
					{msg.parsed.followUp}{#if msg.streaming}<span class="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-full bg-[var(--accent)] align-middle" aria-hidden="true"></span>{/if}
				</p>
			{/if}

			{#if msg.citations && msg.citations.length > 0}
				<CitationSheet citations={msg.citations} />
			{/if}

			{#if !msg.streaming && (msg.latencyMs || msg.pineconeMs)}
				<div class="font-mono-code flex items-center gap-2 pt-0.5 text-[11px] text-[var(--muted)]">
					{#if msg.latencyMs}
						<span>Reply {msg.latencyMs}ms</span>
					{/if}
					{#if msg.latencyMs && msg.pineconeMs}
						<span aria-hidden="true">·</span>
					{/if}
					{#if msg.pineconeMs}
						<span>RAG {msg.pineconeMs}ms</span>
					{/if}
				</div>
			{/if}
		</div>
	</div>
{/if}
