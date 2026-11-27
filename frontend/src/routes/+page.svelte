<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import KramikLogo from '$lib/components/KramikLogo.svelte';

	onMount(() => {
		void goto('/field', { replaceState: true });
	});
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--canvas)] p-6 text-[var(--ink)]">
	<KramikLogo size={48} />
	<h1 class="text-[22px] font-semibold tracking-tight">Kramik AI</h1>
	<div class="flex gap-3">
		<a href="/field" class="rounded-full bg-[var(--gemini-blue)] px-5 py-2.5 text-[14px] font-semibold text-white">
			Open Field Console
		</a>
		<a href="/ops" class="apple-surface rounded-full px-5 py-2.5 text-[14px] font-medium text-[var(--ink)]">
			Open Plant Operations
		</a>
	</div>
</main>
