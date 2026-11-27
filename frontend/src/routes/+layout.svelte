<script lang="ts">
	import '../app.css';
	import { onMount, type Snippet } from 'svelte';
	import { fieldSession } from '$lib/stores/session.svelte';

	interface Props {
		children: Snippet;
	}
	let { children }: Props = $props();

	onMount(() => {
		fieldSession.initTheme();
	});
</script>

{@render children()}
