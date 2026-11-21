/**
 * Thu mic qua AudioWorklet → PCM16 16 kHz (chỉ chạy trên trình duyệt).
 * Không lưu audio: mỗi chunk được gửi đi rồi bỏ.
 */
import { CAPTURE_CHUNK_MS, INPUT_SAMPLE_RATE } from "./config";
import { createDownsampler } from "./pcm";

export const CAPTURE_WORKLET_URL = "/worklets/pcm-capture.js";

export interface MicCapture {
  stop(): void;
}

export class MicDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MicDeniedError";
  }
}

/** Xin quyền mic. Gọi sớm (song song với lấy token / kết nối) để giảm độ trễ. */
export async function requestMic(): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new MicDeniedError("Trình duyệt không hỗ trợ micro (cần HTTPS hoặc localhost).");
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        // Khử vọng rất quan trọng: không có thì tiếng Annie từ loa sẽ kích hoạt barge-in.
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === "NotAllowedError" || name === "SecurityError" || name === "NotFoundError" || name === "OverconstrainedError") {
      throw new MicDeniedError(name === "NotFoundError" ? "Không tìm thấy micro." : "Bé chưa cho phép dùng micro.");
    }
    throw err;
  }
}

/**
 * Nối stream mic vào worklet trên `ctx` (AudioContext dùng chung với playback).
 * `onChunk` nhận PCM16 16 kHz, mỗi chunk ~20 ms (320 mẫu).
 */
export async function startCapture(
  ctx: AudioContext,
  stream: MediaStream,
  onChunk: (pcm16k: Int16Array) => void,
): Promise<MicCapture> {
  await ctx.audioWorklet.addModule(CAPTURE_WORKLET_URL);
  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "pcm-capture", {
    numberOfInputs: 1,
    numberOfOutputs: 0,
    channelCount: 1,
    channelCountMode: "explicit",
    processorOptions: { chunkMs: CAPTURE_CHUNK_MS },
  });
  const down = createDownsampler(ctx.sampleRate, INPUT_SAMPLE_RATE);
  node.port.onmessage = (e: MessageEvent<Float32Array>) => {
    const pcm = down(e.data);
    if (pcm.length) onChunk(pcm);
  };
  source.connect(node);
  return {
    stop() {
      node.port.onmessage = null;
      try {
        source.disconnect();
        node.disconnect();
      } catch {
        /* ignore */
      }
      for (const t of stream.getTracks()) t.stop();
    },
  };
}
