/**
 * Âm hiệu ngắn cho Quiz, tổng hợp bằng Web Audio (không cần file âm thanh, không tải gì thêm).
 * - "correct": ba nốt đi lên + tiếng lấp lánh (~0.7 s).
 * - "wrong": hai nốt đi xuống, nhỏ và mềm ("ơ-ồ"), không gắt, để bé không sợ thử lại.
 * - "tap": một tiếng "póc" rất ngắn khi chạm.
 * Chỉ gọi trong handler của thao tác chạm (trình duyệt cho phép AudioContext chạy).
 * Không có Web Audio (jsdom, trình duyệt cũ) hoặc bị tắt → im lặng, không bao giờ throw.
 */
export type Sfx = "correct" | "wrong" | "tap";

let ctx: AudioContext | null = null;
let muted = false;

/** App tắt/bật âm hiệu (vd. khi phụ huynh chọn im lặng). */
export function setSfxMuted(m: boolean) {
  muted = m;
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

function note(a: AudioContext, freq: number, at: number, dur: number, gain: number, type: OscillatorType = "triangle") {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(a.destination);
  o.start(at);
  o.stop(at + dur + 0.05);
}

export function playSfx(kind: Sfx) {
  if (muted) return;
  try {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.01;
    if (kind === "correct") {
      // Đô – Mi – Son (C6 E6 G6) rồi lấp lánh C7.
      note(a, 1046.5, t, 0.18, 0.18);
      note(a, 1318.5, t + 0.1, 0.18, 0.18);
      note(a, 1568, t + 0.2, 0.32, 0.2);
      note(a, 2093, t + 0.34, 0.4, 0.08, "sine");
      note(a, 2637, t + 0.42, 0.35, 0.05, "sine");
    } else if (kind === "wrong") {
      note(a, 392, t, 0.16, 0.1, "sine");
      note(a, 311, t + 0.15, 0.26, 0.09, "sine");
    } else {
      note(a, 660, t, 0.07, 0.07, "sine");
    }
  } catch {
    /* không phát được → bỏ qua, hình vẫn phản hồi */
  }
}
