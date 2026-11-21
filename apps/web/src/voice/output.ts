/**
 * Đường ra loa cho giọng Annie (chỉ trình duyệt).
 *
 * Vì sao không nối thẳng `ctx.destination`: khử vọng (AEC) của getUserMedia chỉ chắc chắn có tín hiệu
 * tham chiếu với audio phát qua phần tử media / WebRTC; audio Web Audio phát thẳng ra loa có thể KHÔNG
 * được trừ ở một số trình duyệt (Chrome desktop trước đây). Nên: source → MediaStreamAudioDestinationNode
 * → <audio>.srcObject. Hàng đợi gapless vẫn chạy trên AudioContext; interrupt() dừng source ngay nên
 * stream im ngay (thẻ <audio> chỉ còn đệm vài chục ms).
 * Hiệu quả AEC theo từng trình duyệt CHƯA được kiểm chứng — xem docs/research/gemini-live-notes.md.
 * Không tạo được / play() bị chặn → quay về `ctx.destination`.
 */
export interface AnnieOutput {
  /** Nút đích để PlaybackQueue nối source. */
  readonly destination: AudioNode;
  close(): void;
}

export function createAnnieOutput(ctx: AudioContext, onFallback: (dest: AudioNode) => void): AnnieOutput {
  if (typeof ctx.createMediaStreamDestination !== "function" || typeof Audio === "undefined") {
    return { destination: ctx.destination, close() {} };
  }
  let node: MediaStreamAudioDestinationNode;
  let el: HTMLAudioElement;
  try {
    node = ctx.createMediaStreamDestination();
    el = new Audio();
    el.autoplay = true;
    el.setAttribute("playsinline", "");
    el.srcObject = node.stream;
  } catch {
    return { destination: ctx.destination, close() {} };
  }
  // Gọi play() đồng bộ trong user gesture (start()).
  void el.play().catch(() => onFallback(ctx.destination));
  return {
    destination: node,
    close() {
      try {
        el.pause();
        el.srcObject = null;
        node.disconnect();
      } catch {
        /* ignore */
      }
    },
  };
}
