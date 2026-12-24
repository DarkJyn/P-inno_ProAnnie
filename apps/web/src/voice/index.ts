/**
 * Lớp voice của Annie. Dùng ở client component:
 *
 *   const session = await createVoiceSession();   // gọi sớm (lúc mount, SAU khi phụ huynh đã đồng ý) để tải sẵn token + SDK
 *   session.on("showVisual", plan => ...);
 *   button.onclick = () => session.start();        // trong user gesture
 */
import type { LiveTokenResponse } from "@proannie/contracts";
import { MockLiveSession } from "./mockSession";
import type { VoiceSession } from "./types";

export type { StartOptions, VoiceErrorCode, VoiceEvents, VoiceSession, VoiceState } from "./types";
export { annieBrowserSpeaker, pickAnnieBrowserVoice, tapToHearMessage } from "./browserVoice";
export { ANNIE_SYSTEM_INSTRUCTION } from "./persona";
export { MockLiveSession } from "./mockSession";
export { MOCK_SAMPLE_QUESTIONS, quizRepeatMessage } from "./mockScript";
export { HandsFreeController, createChime, type HandsFreeState } from "./handsFree";
export { createWakeListener, wakewordSupported } from "./wakeword";
export { VOICE_MODE } from "./config";

export interface CreateVoiceSessionOptions {
  forceMock?: boolean;
}

/**
 * Hỏi `/api/live-token`: `{mock:true}` → MockLiveSession; có token → phiên Gemini Live
 * (module live + @google/genai được tải động, mock không kéo theo SDK).
 * Lỗi mạng/HTTP khi tạo → vẫn trả phiên live, `start()` sẽ thử lấy token lại và phát `error`
 * (`token`/`network`) nếu vẫn hỏng — UI có thể cho bé chuyển sang mock.
 */
export async function createVoiceSession(opts: CreateVoiceSessionOptions = {}): Promise<VoiceSession> {
  if (opts.forceMock) return new MockLiveSession();
  // [THỬ NGHIỆM] /talk?turn=1 khi dev: nghe → phân loại → kịch bản, không dùng Gemini Live.
  if (process.env.NODE_ENV === "development" && new URLSearchParams(window.location.search).get("turn") === "1") {
    const { TurnVoiceSession } = await import("@/turn/turnSession");
    return new TurnVoiceSession();
  }
  const res = await fetchTokenOnce();
  if (res?.mock === true) return new MockLiveSession();
  const { LiveVoiceSession } = await import("./liveSession");
  return new LiveVoiceSession(res && res.mock === false ? res : null);
}

/**
 * Một request /api/live-token đang bay được dùng chung: React StrictMode chạy effect mount → unmount →
 * mount liền nhau, không có cache này thì mint 2 token. Phiên của lần mount đầu bị stop() trước khi
 * start() nên token không bị dùng; lần mount thứ hai nhận cùng token. Xong request thì xoá cache, để
 * lần vào trang sau lấy token mới (token chỉ dùng được 1 lần).
 */
let inflight: Promise<LiveTokenResponse | null> | null = null;

function fetchTokenOnce(): Promise<LiveTokenResponse | null> {
  if (inflight) return inflight;
  const p = (async () => {
    try {
      const r = await fetch("/api/live-token", { cache: "no-store" });
      return r.ok ? ((await r.json()) as LiveTokenResponse) : null;
    } catch {
      return null;
    }
  })();
  inflight = p;
  void p.finally(() => {
    if (inflight === p) inflight = null;
  });
  return p;
}
