<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Camera, ImagePlus, Video, X } from 'lucide-svelte';
	import { getUIStrings } from '$lib/stores/i18n';
	import { fieldSession } from '$lib/stores/session.svelte';

	interface Props {
		open: boolean;
		onClose: () => void;
		onCapture: (base64JPEG: string, caption: string, previewDataUrl: string) => void;
		onStartLiveVideo?: (stream: MediaStream) => void;
	}
	let { open, onClose, onCapture, onStartLiveVideo }: Props = $props();

	let videoEl: HTMLVideoElement | undefined = $state();
	let caption = $state('');
	let cameraError = $state<string | null>(null);
	let stream: MediaStream | null = null;
	const t = $derived(getUIStrings(fieldSession.language));

	$effect(() => {
		if (open) void startCamera();
		else stopCamera();
	});

	onDestroy(stopCamera);

	async function startCamera(): Promise<void> {
		cameraError = null;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: 1024, height: 768 } });
			if (videoEl) videoEl.srcObject = stream;
		} catch {
			cameraError = 'Camera unavailable. You can upload an image below instead.';
		}
	}

	function stopCamera(): void {
		if (stream) {
			for (const t of stream.getTracks()) t.stop();
			stream = null;
		}
	}

	function snapFromVideo(): void {
		if (!videoEl || videoEl.videoWidth === 0) return;
		const canvas = document.createElement('canvas');
		canvas.width = 1024;
		canvas.height = 768;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.drawImage(videoEl, 0, 0, 1024, 768);
		emitCanvas(canvas);
	}

	function handleUpload(e: Event): void {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		const img = new Image();
		const url = URL.createObjectURL(file);
		img.onload = () => {
			const canvas = document.createElement('canvas');
			canvas.width = 1024;
			canvas.height = 768;
			const ctx = canvas.getContext('2d');
			if (ctx) {
				ctx.drawImage(img, 0, 0, 1024, 768);
				emitCanvas(canvas);
			}
			URL.revokeObjectURL(url);
		};
		img.src = url;
	}

	function emitCanvas(canvas: HTMLCanvasElement): void {
		const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
		onCapture(dataUrl.split(',')[1] ?? '', caption.trim(), dataUrl);
		caption = '';
		onClose();
	}

	function startLiveStream(): void {
		if (!stream || !onStartLiveVideo) return;
		const handed = stream;
		stream = null;
		onStartLiveVideo(handed);
		onClose();
	}
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-end justify-center bg-[var(--dim)] backdrop-blur-xs sm:items-center sm:p-4" role="dialog" aria-label="Show equipment">
		<div class="tk-surface w-full max-w-md rounded-t-3xl p-5 shadow-2xl sm:rounded-3xl">
			<div class="mb-3.5 flex items-center justify-between">
				<div>
					<h3 class="text-[17px] font-medium text-[var(--ink)]">{t.cameraTitle}</h3>
					<p class="text-[13px] text-[var(--muted)]">{t.cameraSubtitle}</p>
				</div>
				<button type="button" onclick={onClose} aria-label="Close camera modal" class="tk-btn flex h-9 w-9 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface-alt)] text-[var(--ink)]">
					<X size={16} strokeWidth={1.8} />
				</button>
			</div>

			<div class="relative mb-3.5 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--bg)]">
				{#if cameraError}
					<p class="max-w-xs px-4 text-center text-[13.5px] text-[var(--muted)]">{cameraError}</p>
				{:else}
					<video bind:this={videoEl} autoplay playsinline muted class="h-full w-full object-cover"></video>
				{/if}
			</div>

			<div class="mb-3 flex items-center gap-2">
				<input
					type="text"
					bind:value={caption}
					placeholder={t.cameraNotePlaceholder}
					class="h-10 min-w-0 flex-1 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-alt)] px-4 text-[14px] text-[var(--ink)] placeholder:text-[var(--muted)]"
				/>
				<label
					aria-label="Upload image"
					class="tk-btn flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-alt)] px-3.5 text-[13px] font-medium text-[var(--ink)]"
				>
					<ImagePlus size={15} strokeWidth={1.8} />
					<span>{t.uploadBtn}</span>
					<input type="file" accept="image/*" onchange={handleUpload} class="hidden" />
				</label>
			</div>

			<div class={`grid gap-2.5 ${onStartLiveVideo ? 'grid-cols-2' : 'grid-cols-1'}`}>
				<button
					type="button"
					disabled={Boolean(cameraError)}
					onclick={snapFromVideo}
					class="tk-btn flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 text-[14px] font-medium text-[var(--accent-ink)] disabled:opacity-40"
				>
					<Camera size={16} strokeWidth={1.8} />
					<span>{t.takePhotoBtn}</span>
				</button>

				{#if onStartLiveVideo}
					<button
						type="button"
						disabled={Boolean(cameraError)}
						onclick={startLiveStream}
						class="tk-btn flex h-11 items-center justify-center gap-2 rounded-full border border-[var(--accent)]/45 bg-[var(--accent-tint)] px-4 text-[14px] font-medium text-[var(--accent-ice)] disabled:opacity-40"
					>
						<Video size={16} strokeWidth={1.8} />
						<span>{t.liveVideoBtn}</span>
					</button>
				{/if}
			</div>
		</div>
	</div>
{/if}
