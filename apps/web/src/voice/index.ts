/**
 * Lớp voice của Annie. Dùng ở client component:
 *
 *   const session = await createVoiceSession();   // gọi sớm (lúc mount) để tải sẵn token + SDK
 *   session.on("showVisual", plan => ...);
 *   button.onclick = () => session.start();        // trong user gesture
 */
import type { LiveTokenResponse } from "@proannie/contracts";
import { MockLiveSession } from "./mockSession";
import type { VoiceSession } from "./types";

export type { VoiceErrorCode, VoiceEvents, VoiceSession, VoiceState } from "./types";
export { ANNIE_SYSTEM_INSTRUCTION } from "./persona";
export { MockLiveSession } from "./mockSession";
export { MOCK_SAMPLE_QUESTIONS } from "./mockScript";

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
  let res: LiveTokenResponse | null = null;
  try {
    const r = await fetch("/api/live-token", { cache: "no-store" });
    if (r.ok) res = (await r.json()) as LiveTokenResponse;
  } catch {
    res = null;
  }
  if (res?.mock === true) return new MockLiveSession();
  const { LiveVoiceSession } = await import("./liveSession");
  return new LiveVoiceSession(res && res.mock === false ? res : null);
}
