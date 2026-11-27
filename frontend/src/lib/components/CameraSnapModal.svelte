<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Camera, ImagePlus, Sparkles, X } from 'lucide-svelte';

	interface Props {
		open: boolean;
		onClose: () => void;
		onCapture: (base64JPEG: string, caption: string, previewDataUrl: string) => void;
	}
	let { open, onClose, onCapture }: Props = $props();

	let videoEl: HTMLVideoElement | undefined = $state();
	let caption = $state('ABB PVS-100 red LED blinking 3 times — inspect E06 overtemperature');
	let cameraError = $state<string | null>(null);
	let stream: MediaStream | null = null;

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
			cameraError = 'Camera unavailable. Upload an equipment photo or use the fault snap below.';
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

	function snapSampleFaultPhoto(): void {
		const canvas = document.createElement('canvas');
		canvas.width = 1024;
		canvas.height = 768;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.fillStyle = '#131824';
		ctx.fillRect(0, 0, 1024, 768);
		ctx.strokeStyle = '#334155';
		ctx.lineWidth = 4;
		ctx.strokeRect(120, 90, 784, 588);
		ctx.fillStyle = '#0a0d14';
		ctx.fillRect(200, 170, 624, 180);
		ctx.fillStyle = '#e5534b';
		ctx.beginPath();
		ctx.arc(280, 260, 26, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#f0a52b';
		ctx.font = 'bold 40px sans-serif';
		ctx.fillText('ABB PVS-100 · Fault E06', 340, 252);
		ctx.fillStyle = '#8891a1';
		ctx.font = '24px monospace';
		ctx.fillText('Heatsink 91°C · Fan 940 RPM', 340, 304);
		emitCanvas(canvas);
	}

	function emitCanvas(canvas: HTMLCanvasElement): void {
		const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
		onCapture(dataUrl.split(',')[1] ?? '', caption, dataUrl);
		onClose();
	}
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-end justify-center bg-[var(--dim)] sm:items-center sm:p-4" role="dialog" aria-label="Inspect Equipment">
		<div class="tk-surface w-full max-w-lg rounded-t-2xl p-5 sm:rounded-2xl">
			<div class="mb-3.5 flex items-center justify-between">
				<div>
					<h3 class="text-[18px] font-medium text-[var(--ink)]">Snap equipment</h3>
					<p class="text-[14px] text-[var(--muted)]">Capture a fault LED, nameplate, or terminal block</p>
				</div>
				<button type="button" onclick={onClose} aria-label="Close camera modal" class="tk-btn flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface-alt)] text-[var(--ink)]">
					<X size={18} strokeWidth={1.8} />
				</button>
			</div>

			<div class="relative mb-3.5 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--bg)]">
				{#if cameraError}
					<p class="max-w-xs px-4 text-center text-[14px] text-[var(--muted)]">{cameraError}</p>
				{:else}
					<video bind:this={videoEl} autoplay playsinline muted class="h-full w-full object-cover"></video>
				{/if}
			</div>

			<input
				type="text"
				bind:value={caption}
				placeholder="Describe visual symptom..."
				class="mb-3.5 h-12 w-full rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface-alt)] px-4 text-[16px] text-[var(--ink)]"
			/>

			<div class="grid grid-cols-3 gap-2.5">
				<button
					type="button"
					disabled={Boolean(cameraError)}
					onclick={snapFromVideo}
					class="tk-btn flex h-12 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-[14px] font-medium text-[var(--accent-ink)] disabled:opacity-40"
				>
					<Camera size={16} strokeWidth={1.8} />
					<span>Capture</span>
				</button>

				<label class="tk-btn flex h-12 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--hairline-strong)] bg-[var(--surface-alt)] px-3 text-[14px] font-medium text-[var(--ink)]">
					<ImagePlus size={16} strokeWidth={1.8} />
					<span>Upload</span>
					<input type="file" accept="image/*" onchange={handleUpload} class="hidden" />
				</label>

				<button
					type="button"
					onclick={snapSampleFaultPhoto}
					class="tk-btn flex h-12 items-center justify-center gap-1.5 rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-tint)] px-3 text-[14px] font-medium text-[var(--warn)]"
				>
					<Sparkles size={16} strokeWidth={1.8} />
					<span>Fault photo</span>
				</button>
			</div>
		</div>
	</div>
{/if}
