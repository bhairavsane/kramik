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
			cameraError = 'Camera permission unavailable. Upload a photo or run a sample equipment snap below.';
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
		ctx.fillStyle = '#141416';
		ctx.fillRect(0, 0, 1024, 768);
		ctx.strokeStyle = '#38383A';
		ctx.lineWidth = 4;
		ctx.strokeRect(120, 90, 784, 588);
		ctx.fillStyle = '#0A0A0C';
		ctx.fillRect(200, 170, 624, 180);
		ctx.fillStyle = '#FF453A';
		ctx.beginPath();
		ctx.arc(280, 260, 26, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#FF9F0A';
		ctx.font = 'bold 40px sans-serif';
		ctx.fillText('ABB PVS-100 · Fault E06', 340, 252);
		ctx.fillStyle = '#A1A1A6';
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
	<div class="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-label="Snap Component">
		<div class="apple-surface w-full max-w-lg rounded-t-3xl p-5 shadow-2xl sm:rounded-3xl">
			<div class="mb-3.5 flex items-center justify-between">
				<div>
					<h3 class="text-[17px] font-semibold text-[var(--ink)]">Inspect Equipment</h3>
					<p class="text-[13px] text-[var(--ink-secondary)]">Snap a fault LED, nameplate, or terminal block</p>
				</div>
				<button type="button" onclick={onClose} class="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)]">
					<X size={18} strokeWidth={1.8} />
				</button>
			</div>

			<div class="relative mb-3.5 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--hairline)] bg-black/70">
				{#if cameraError}
					<p class="max-w-xs px-4 text-center text-[13px] text-[var(--ink-secondary)]">{cameraError}</p>
				{:else}
					<video bind:this={videoEl} autoplay playsinline muted class="h-full w-full object-cover"></video>
				{/if}
			</div>

			<input
				type="text"
				bind:value={caption}
				placeholder="Add context (e.g., Red LED blinking 3x)..."
				class="mb-3.5 w-full rounded-2xl border border-[var(--hairline)] bg-[var(--surface-pill)] px-4 py-2.5 text-[14px] text-[var(--ink)] focus:border-[var(--gemini-blue)] focus:outline-none"
			/>

			<div class="grid grid-cols-3 gap-2.5">
				<button
					type="button"
					disabled={Boolean(cameraError)}
					onclick={snapFromVideo}
					class="apple-ease flex h-12 items-center justify-center gap-1.5 rounded-full bg-[var(--gemini-blue)] px-3 text-[13px] font-semibold text-white disabled:opacity-40"
				>
					<Camera size={16} strokeWidth={1.8} />
					Capture
				</button>

				<label class="apple-ease flex h-12 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-pill)] px-3 text-[13px] font-semibold text-[var(--ink)]">
					<ImagePlus size={16} strokeWidth={1.8} />
					Upload
					<input type="file" accept="image/*" onchange={handleUpload} class="hidden" />
				</label>

				<button
					type="button"
					onclick={snapSampleFaultPhoto}
					class="apple-ease flex h-12 items-center justify-center gap-1.5 rounded-full bg-[var(--amber-tint)] px-3 text-[13px] font-semibold text-[var(--apple-amber)]"
				>
					<Sparkles size={16} strokeWidth={1.8} />
					Sample Snap
				</button>
			</div>
		</div>
	</div>
{/if}
