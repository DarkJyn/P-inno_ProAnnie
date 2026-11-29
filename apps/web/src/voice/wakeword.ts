/**
 * [DEMO rảnh tay] Wakeword "Annie ơi" không cần huấn luyện: dùng nhận dạng giọng nói có sẵn của Chrome
 * (Web Speech API, vi-VN) CHỈ để dò cụm gọi tên. Việc hiểu câu hỏi vẫn do Gemini nghe thẳng audio.
 * Hạn chế (chấp nhận cho demo): chỉ Chrome máy tính; audio lúc ngủ đi qua dịch vụ nhận dạng của Google.
 * Bản chính thức: mô hình wakeword trên máy + Qwen Omni xác nhận (spec §5.1).
 */

import { voiceDebug } from "./debug";

/** Bỏ dấu, chữ thường, gộp khoảng trắng. "đ" → "d". */
export function normalizeVi(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Gập một chuỗi (đã bỏ dấu) về "khung phát âm" để các cách nhận dạng khác nhau của "Annie" trùng nhau:
 * bỏ "h" đầu, "nh"→"n", "y"/"ie"→"i", "e"→"a" (Enny ≈ Annie), gộp chữ lặp ("nn"→"n").
 * "annie", "ani", "any", "anh nhi", "en ni", "e ni", "hanni" → "ani".
 */
export function phonetic(s: string): string {
  return s
    .replace(/^h/, "")
    .replace(/nh/g, "n")
    .replace(/ie/g, "i")
    .replace(/y/g, "i")
    .replace(/e/g, "a")
    .replace(/(.)\1+/g, "$1");
}

/** Âm "ơi" sau khi bỏ dấu: ơi/ời/ới/ôi → "oi"; hay bị nghe thành "ui", "hoi" (hỏi), "oy", "ui". */
const CALL = new Set(["oi", "ui", "hoi", "oy", "uoi"]);
/** Tên đủ dài, hiếm trong câu tiếng Việt → tin được. */
const NAME_STRONG = new Set(["ani"]);
/** Tên ngắn/dễ nhầm ("an", "ni") → chỉ nhận khi cả câu là một lời gọi ngắn ("An ơi!", "Ni ơi"). */
const NAME_WEAK = new Set(["an", "ni", "na"]);
/** Câu gọi ngắn tối đa bao nhiêu từ để nhận tên ngắn / tên không kèm "ơi". */
const SHORT_CALL_TOKENS = 3;

/**
 * Có phải bé gọi "Annie ơi"? Dò theo cụm từ (đã bỏ dấu, gập phát âm), chịu được các cách Chrome/Edge chép:
 * "Annie ơi", "Ani ơi", "Anh Ni ơi", "An nhi ơi", "Ê ni ơi", "Enny ơi", "Annie ới", "Annie hỏi"…
 * - Tên đủ ("ani", ghép từ 1–3 từ liền nhau) + "ơi" ở bất kỳ đâu trong câu → nhận.
 * - Tên ngắn ("an", "ni") + "ơi" → chỉ nhận khi cả câu ≤ 3 từ (tránh "anh ơi cho em hỏi…").
 * - Chỉ gọi tên trần ("Annie!", "An Ni") → nhận khi cả câu CHỈ là tên; không nhận "Annie đây", "Annie vẽ…".
 */
export function matchWake(text: string): boolean {
  const toks = normalizeVi(text).split(" ").filter(Boolean);
  if (!toks.length) return false;
  const short = toks.length <= SHORT_CALL_TOKENS;
  for (let i = 0; i < toks.length; i++) {
    for (let len = 1; len <= 3 && i + len <= toks.length; len++) {
      const name = phonetic(toks.slice(i, i + len).join(""));
      const next = toks[i + len];
      const called = next !== undefined && CALL.has(next);
      if (NAME_STRONG.has(name) && (called || toks.length === len)) return true;
      if (NAME_WEAK.has(name) && called && short) return true;
    }
  }
  return false;
}

/** Annie tự xưng tên: dùng để bỏ qua wakeword do tiếng vọng của chính Annie. */
export function mentionsAnnie(text: string): number {
  return (normalizeVi(text).match(/\bannie\b/g) ?? []).length;
}

export interface WakeListener {
  start(): void;
  stop(): void;
  readonly running: boolean;
}

export interface WakeListenerOptions {
  onWake: (heard: string) => void;
  /** Lỗi không phục hồi được (bị chặn quyền mic / không hỗ trợ). */
  onFatal?: (reason: string) => void;
  lang?: string;
}

type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function srConstructor(): (new () => SR) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function wakewordSupported(): boolean {
  return srConstructor() !== null;
}

const COOLDOWN_MS = 1500;
const RESTART_MS = 150;
const FOREIGN_ABORT_BASE_MS = 1000;
const FOREIGN_ABORT_MAX_MS = 8000;

const pageHidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

/**
 * Nghe liên tục; trình duyệt tự dừng sau một lúc → tự khởi động lại khi còn `running`.
 * Sau mỗi lần bắt được: abort để xoá kết quả cũ (không bắn lại cùng một câu) + nghỉ COOLDOWN_MS.
 *
 * Trình duyệt chỉ cho MỘT bộ nhận dạng chạy tại một thời điểm: tab khác (hoặc ứng dụng khác) bật lên sẽ
 * huỷ (`aborted`) bộ của mình. Vì vậy:
 * - tab bị ẩn → dừng nghe, hiện lại → nghe tiếp (chỉ tab đang xem mới nghe);
 * - bị huỷ mà không phải do mình → chờ lâu dần (1 s, 2 s, 4 s… tối đa 8 s) trước khi bật lại, để hai tab
 *   không giành nhau thành vòng lặp.
 */
export function createWakeListener(opts: WakeListenerOptions): WakeListener | null {
  const Ctor = srConstructor();
  if (!Ctor) return null;
  let rec: SR | null = null;
  let running = false;
  let lastWake = 0;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  /** Số lần liên tiếp bị huỷ từ bên ngoài (reset khi nghe được gì đó). */
  let foreignAborts = 0;

  const clearRestart = () => {
    if (restartTimer) clearTimeout(restartTimer);
    restartTimer = null;
  };

  /** Huỷ bộ đang chạy theo ý mình (không tính là bị tab khác huỷ, không tự bật lại). */
  const abortOwn = () => {
    const r = rec;
    rec = null;
    try {
      r?.abort();
    } catch {
      /* ignore */
    }
  };

  const scheduleRestart = (ms: number) => {
    clearRestart();
    restartTimer = setTimeout(() => {
      restartTimer = null;
      spawn();
    }, ms);
  };

  const spawn = () => {
    if (!running || rec || pageHidden()) return;
    const r = new Ctor();
    rec = r;
    let abortedByOther = false;
    r.lang = opts.lang ?? "vi-VN";
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 5;
    r.onresult = (e) => {
      if (rec !== r) return;
      foreignAborts = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        for (let a = 0; a < res.length; a++) {
          const heard = res[a]!.transcript;
          voiceDebug({ kind: "wake-heard", text: heard, final: res.isFinal, matched: matchWake(heard) });
          if (!matchWake(heard)) continue;
          const now = Date.now();
          if (now - lastWake < COOLDOWN_MS) return;
          lastWake = now;
          // Xoá kết quả cũ rồi nghe lại ngay (abortOwn không tự bật lại).
          abortOwn();
          scheduleRestart(RESTART_MS);
          opts.onWake(heard);
          return;
        }
      }
    };
    r.onerror = (e) => {
      if (rec !== r) return; // lỗi của bộ mình đã chủ động huỷ
      voiceDebug({ kind: "wake-status", status: `error: ${e.error}` });
      if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "language-not-supported") {
        running = false;
        opts.onFatal?.(e.error);
      }
      if (e.error === "aborted") abortedByOther = true;
      // no-speech / network: onend sẽ khởi động lại.
    };
    r.onend = () => {
      if (rec !== r) return;
      rec = null;
      if (!running) return;
      if (abortedByOther) {
        foreignAborts++;
        const wait = Math.min(FOREIGN_ABORT_MAX_MS, FOREIGN_ABORT_BASE_MS * 2 ** (foreignAborts - 1));
        voiceDebug({ kind: "wake-status", status: `bị huỷ từ bên ngoài (tab/ứng dụng khác?) → chờ ${wait} ms` });
        scheduleRestart(wait);
      } else {
        voiceDebug({ kind: "wake-status", status: "ended (sẽ tự bật lại)" });
        scheduleRestart(RESTART_MS);
      }
    };
    try {
      r.start();
      voiceDebug({ kind: "wake-status", status: "listening" });
    } catch {
      rec = null;
      scheduleRestart(500);
    }
  };

  const onVisibility = () => {
    if (!running) return;
    if (pageHidden()) {
      voiceDebug({ kind: "wake-status", status: "tab ẩn → tạm dừng nghe" });
      clearRestart();
      abortOwn();
    } else {
      foreignAborts = 0;
      spawn();
    }
  };

  return {
    get running() {
      return running;
    },
    start() {
      if (running) return;
      running = true;
      foreignAborts = 0;
      if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibility);
      spawn();
    },
    stop() {
      running = false;
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibility);
      clearRestart();
      abortOwn();
    },
  };
}
