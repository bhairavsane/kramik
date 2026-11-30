// Off-main-thread 16kHz 16-bit mono PCM anti-aliased downsampler + VAD frame emitter.
const TARGET_RATE = 16000;
const FRAME_SAMPLES = 640; // 40ms @ 16kHz = 1,280 bytes

class PCMCaptureProcessor extends AudioWorkletProcessor {
	constructor() {
		super();
		this.buffer = new Int16Array(FRAME_SAMPLES);
		this.offset = 0;
		this.phase = 0;
		this.accum = 0;
		this.accumCount = 0;
	}

	/**
	 * Boxcar anti-aliasing decimation prevents >8kHz VFD/machinery whine from folding into speech band.
	 * @param {Float32Array[][]} inputs
	 * @returns {boolean}
	 */
	process(inputs) {
		const input = inputs[0];
		if (!input || input.length === 0 || input[0].length === 0) {
			return true;
		}
		const channel = input[0];
		const step = TARGET_RATE / sampleRate;

		for (let i = 0; i < channel.length; i++) {
			this.accum += channel[i];
			this.accumCount++;
			this.phase += step;

			if (this.phase >= 1.0) {
				this.phase -= 1.0;
				const avg = this.accumCount > 0 ? this.accum / this.accumCount : channel[i];
				this.accum = 0;
				this.accumCount = 0;

				const clamped = Math.max(-1, Math.min(1, avg));
				this.buffer[this.offset++] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;

				if (this.offset >= FRAME_SAMPLES) {
					const out = new Int16Array(this.buffer);
					this.port.postMessage(out.buffer, [out.buffer]);
					this.offset = 0;
				}
			}
		}
		return true;
	}
}

registerProcessor('pcm-capture-processor', PCMCaptureProcessor);
