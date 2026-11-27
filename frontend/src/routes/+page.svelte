<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import KramikLogo from '$lib/components/KramikLogo.svelte';

	onMount(() => {
		void goto('/field', { replaceState: true });
	});
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0B0E14] p-6">
	<KramikLogo size={48} />
	<h1 class="font-display text-lg font-bold text-[#F1F5F9]">KRAMIK AI // SUBSTATION CONSOLE</h1>
	<div class="flex gap-3">
		<a href="/field" class="font-display rounded-[4px] bg-[#00E5C3] px-5 py-3 text-xs font-bold text-[#051B16]">
			OPEN /FIELD CONSOLE
		</a>
		<a href="/ops" class="font-display rounded-[4px] border border-[#242E3F] bg-[#121721] px-5 py-3 text-xs font-bold text-[#F1F5F9]">
			OPEN /OPS DASHBOARD
		</a>
	</div>
</main>
