<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Camera, Upload, Zap, X } from 'lucide-svelte';

	interface Props {
		open: boolean;
		onClose: () => void;
		onCapture: (base64JPEG: string, caption: string, previewDataUrl: string) => void;
	}
	let { open, onClose, onCapture }: Props = $props();

	let videoEl: HTMLVideoElement | undefined = $state();
	let caption = $state('ABB PVS-100 red LED blinking 3 times — E06 / E04 diagnostic check');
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
			if (videoEl) {
				videoEl.srcObject = stream;
			}
		} catch {
			cameraError = 'Live camera unavailable — upload a component photo or use Sample Fault Snap below.';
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
		ctx.fillStyle = '#141923';
		ctx.fillRect(0, 0, 1024, 768);
		ctx.strokeStyle = '#364663';
		ctx.lineWidth = 6;
		ctx.strokeRect(120, 90, 784, 588);
		ctx.fillStyle = '#080A0F';
		ctx.fillRect(200, 170, 624, 180);
		ctx.fillStyle = '#EF4444';
		ctx.beginPath();
		ctx.arc(280, 260, 26, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#FFB020';
		ctx.font = 'bold 42px monospace';
		ctx.fillText('ABB PVS-100 // FAULT E06', 340, 250);
		ctx.fillStyle = '#94A3B8';
		ctx.font = '26px monospace';
		ctx.fillText('HEATSINK TEMP: 91C | FAN RPM: 940', 340, 305);
		emitCanvas(canvas);
	}

	function emitCanvas(canvas: HTMLCanvasElement): void {
		const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
		const b64 = dataUrl.split(',')[1] ?? '';
		onCapture(b64, caption, dataUrl);
		onClose();
	}
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3" role="dialog" aria-label="Snap Component Camera">
		<div class="w-full max-w-lg rounded-[4px] border border-[#364663] bg-[#121721] p-4">
			<div class="mb-3 flex items-center justify-between">
				<span class="font-display text-sm font-bold text-[#00E5C3]">SNAP & ASK // 1024x768 JPEG</span>
				<button type="button" onclick={onClose} class="rounded-[4px] border border-[#242E3F] p-2 text-[#94A3B8] hover:text-white">
					<X size={18} strokeWidth={1.75} />
				</button>
			</div>

			<div class="recessed-well relative mb-3 flex aspect-[4/3] w-full items-center justify-center overflow-hidden">
				{#if cameraError}
					<p class="px-6 text-center text-xs text-[#94A3B8]">{cameraError}</p>
				{:else}
					<video bind:this={videoEl} autoplay playsinline muted class="h-full w-full object-cover"></video>
				{/if}
			</div>

			<input
				type="text"
				bind:value={caption}
				placeholder="Describe visual symptom (e.g. red LED blink)..."
				class="mb-3 w-full rounded-[4px] border border-[#242E3F] bg-[#080A0F] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#00E5C3] focus:outline-none"
			/>

			<div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
				<button
					type="button"
					disabled={Boolean(cameraError)}
					onclick={snapFromVideo}
					class="font-display flex h-14 items-center justify-center gap-1.5 rounded-[4px] bg-[#00E5C3] px-3 text-xs font-bold text-[#051B16] disabled:opacity-40"
				>
					<Camera size={16} strokeWidth={1.75} />
					CAPTURE CAM
				</button>

				<label class="font-display flex h-14 cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-[#364663] bg-[#19202E] px-3 text-xs font-bold text-[#F1F5F9]">
					<Upload size={16} strokeWidth={1.75} />
					UPLOAD IMG
					<input type="file" accept="image/*" onchange={handleUpload} class="hidden" />
				</label>

				<button
					type="button"
					onclick={snapSampleFaultPhoto}
					class="font-display flex h-14 items-center justify-center gap-1.5 rounded-[4px] border border-[#FFB020]/60 bg-[#FFB020]/15 px-3 text-xs font-bold text-[#FFB020]"
				>
					<Zap size={16} strokeWidth={1.75} />
					FAULT PHOTO
				</button>
			</div>
		</div>
	</div>
{/if}
