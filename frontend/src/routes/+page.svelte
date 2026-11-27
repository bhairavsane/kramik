<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import KramikLogo from '$lib/components/KramikLogo.svelte';

	onMount(() => {
		void goto('/field', { replaceState: true });
	});
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg)] p-6 text-[var(--ink)]">
	<KramikLogo size={48} />
	<h1 class="text-[24px] font-medium tracking-[-0.02em]">Kramik AI</h1>
	<div class="flex gap-3">
		<a href="/field" class="tk-btn rounded-xl bg-[var(--accent)] px-5 py-3 text-[15px] font-medium text-[var(--accent-ink)]">
			Open field console
		</a>
		<a href="/ops" class="tk-btn tk-surface rounded-xl px-5 py-3 text-[15px] font-medium text-[var(--ink)]">
			Open plant operations
		</a>
	</div>
</main>
