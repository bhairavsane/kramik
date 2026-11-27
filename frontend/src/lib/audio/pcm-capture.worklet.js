// Off-main-thread 16kHz 16-bit mono PCM downsampler + VAD energy frame emitter.
const TARGET_RATE = 16000;
const FRAME_SAMPLES = 640; // 40ms @ 16kHz = 1,280 bytes

class PCMCaptureProcessor extends AudioWorkletProcessor {
	constructor() {
		super();
		this.buffer = new Int16Array(FRAME_SAMPLES);
		this.offset = 0;
		this.phase = 0;
	}

	/**
	 * @param {Float32Array[][]} inputs
	 * @returns {boolean}
	 */
	process(inputs) {
		const input = inputs[0];
		if (!input || input.length === 0 || input[0].length === 0) {
			return true;
		}
		const channel = input[0];
		const ratio = sampleRate / TARGET_RATE;

		while (this.phase < channel.length) {
			const idx = Math.floor(this.phase);
			const s = Math.max(-1, Math.min(1, channel[idx]));
			this.buffer[this.offset++] = s < 0 ? s * 0x8000 : s * 0x7fff;

			if (this.offset >= FRAME_SAMPLES) {
				const out = new Int16Array(this.buffer);
				this.port.postMessage(out.buffer, [out.buffer]);
				this.offset = 0;
			}
			this.phase += ratio;
		}
		this.phase -= channel.length;
		return true;
	}
}

registerProcessor('pcm-capture-processor', PCMCaptureProcessor);
