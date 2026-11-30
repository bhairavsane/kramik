<script lang="ts">
	import '../app.css';
	import { onMount, type Snippet } from 'svelte';
	import { Lock, ArrowRight } from 'lucide-svelte';
	import KramikLogo from '$lib/components/KramikLogo.svelte';
	import { resolveBackendURL } from '$lib/audio/ws-client';
	import { fieldSession } from '$lib/stores/session.svelte';

	interface Props {
		children: Snippet;
	}
	let { children }: Props = $props();

	let authChecked = $state(false);
	let locked = $state(false);
	let passkey = $state('');
	let authError = $state<string | null>(null);
	let unlocking = $state(false);

	const apiBase = resolveBackendURL();

	onMount(() => {
		fieldSession.initTheme();
		void verifyOrUnlockFromURL();
	});

	async function verifyOrUnlockFromURL(): Promise<void> {
		try {
			const url = new URL(window.location.href);
			const urlKey = url.searchParams.get('key');
			if (urlKey) {
				url.searchParams.delete('key');
				window.history.replaceState({}, '', url.pathname + url.search + url.hash);
				const ok = await submitKey(urlKey);
				if (ok) {
					authChecked = true;
					return;
				}
			}
			const res = await fetch(`${apiBase}/api/auth/status`, { credentials: 'include' });
			if (res.ok) {
				const data = (await res.json()) as { required?: boolean; authenticated?: boolean };
				locked = Boolean(data.required && !data.authenticated);
			}
		} catch {
			locked = false;
		} finally {
			authChecked = true;
		}
	}

	async function submitKey(key: string): Promise<boolean> {
		unlocking = true;
		authError = null;
		try {
			const res = await fetch(`${apiBase}/api/auth/unlock`, {
				method: 'POST',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ key: key.trim() })
			});
			if (res.ok) {
				locked = false;
				return true;
			}
			authError = 'Invalid evaluator access key';
			return false;
		} catch {
			authError = 'Could not reach server';
			return false;
		} finally {
			unlocking = false;
		}
	}

	function handleUnlockSubmit(e: SubmitEvent): void {
		e.preventDefault();
		if (!passkey.trim() || unlocking) return;
		void submitKey(passkey);
	}
</script>

{#if locked && authChecked}
	<main class="flex min-h-dvh items-center justify-center bg-[var(--bg)] p-4 text-[var(--ink)]">
		<form onsubmit={handleUnlockSubmit} class="tk-surface w-full max-w-sm space-y-4 rounded-2xl p-6">
			<div class="flex items-center gap-3">
				<KramikLogo size={32} />
				<div>
					<h1 class="text-[18px] font-medium text-[var(--ink)]">Evaluator Console Access</h1>
					<p class="text-[13px] text-[var(--muted)]">Enter your demo key to unlock Kramik AI</p>
				</div>
			</div>
			<div class="relative">
				<Lock size={15} strokeWidth={1.8} class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--muted)]" />
				<input
					type="password"
					bind:value={passkey}
					placeholder="Demo access key..."
					class="h-11 w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface-alt)] pr-4 pl-10 text-[15px] text-[var(--ink)]"
				/>
			</div>
			{#if authError}
				<p class="text-[13px] text-[var(--danger)]">{authError}</p>
			{/if}
			<button
				type="submit"
				disabled={unlocking}
				class="tk-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-[14px] font-medium text-[var(--accent-ink)] disabled:opacity-50"
			>
				<span>{unlocking ? 'Verifying...' : 'Unlock console'}</span>
				<ArrowRight size={15} strokeWidth={1.8} />
			</button>
		</form>
	</main>
{:else}
	{@render children()}
{/if}
