// AudioWorklet thu mic: gom mẫu Float32 ở sample rate gốc của AudioContext thành chunk ~20 ms
// rồi chuyển (transfer, không copy) về main thread. Hạ mẫu 16 kHz + PCM16 làm ở main thread
// bằng hàm thuần trong src/voice/pcm.ts (test được). Chi phí main thread ~0.1 ms/chunk.
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const chunkMs = (options && options.processorOptions && options.processorOptions.chunkMs) || 20;
    // `sampleRate` là biến toàn cục trong AudioWorkletGlobalScope.
    this.size = Math.max(128, Math.round((sampleRate * chunkMs) / 1000));
    this.buf = new Float32Array(this.size);
    this.len = 0;
    this.port.onmessage = (e) => {
      if (e.data === "flush" && this.len > 0) this.emit();
    };
  }

  emit() {
    const out = this.buf.slice(0, this.len);
    this.port.postMessage(out, [out.buffer]);
    this.len = 0;
  }

  process(inputs) {
    const input = inputs[0];
    const ch = input && input[0];
    if (!ch) return true;
    let i = 0;
    while (i < ch.length) {
      const n = Math.min(ch.length - i, this.size - this.len);
      this.buf.set(ch.subarray(i, i + n), this.len);
      this.len += n;
      i += n;
      if (this.len === this.size) this.emit();
    }
    return true;
  }
}

registerProcessor("pcm-capture", PcmCaptureProcessor);
