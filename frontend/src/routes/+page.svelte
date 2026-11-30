<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import KramikLogo from '$lib/components/KramikLogo.svelte';

	onMount(() => {
		void goto('/field', { replaceState: true });
	});
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-5 bg-[var(--bg)] p-6 text-[var(--ink)]">
	<div class="flex items-center gap-3.5">
		<KramikLogo size={44} variant="badge" />
		<KramikLogo size={26} variant="wordmark" />
	</div>
	<div class="flex gap-3">
		<a href="/field" class="tk-btn rounded-xl bg-[var(--accent)] px-5 py-3 text-[15px] font-medium text-[var(--accent-ink)]">
			Open field console
		</a>
		<a href="/ops" class="tk-btn tk-surface rounded-xl px-5 py-3 text-[15px] font-medium text-[var(--ink)]">
			Open plant operations
		</a>
	</div>
</main>
