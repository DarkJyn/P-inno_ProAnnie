import type { VisualPlan } from "@proannie/contracts";

export type VoiceState = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "error";

export type VoiceErrorCode = "mic_denied" | "network" | "token" | "unknown";

export interface VoiceEvents {
  state: VoiceState;
  transcript: { role: "child" | "annie"; text: string; final: boolean };
  showVisual: VisualPlan;
  focusStep: number;
  interrupted: void;
  /** Model đoán bé chưa nói xong (waitingForInput / NEED_MORE_INPUT): Annie vẫn nghe, UI hiện "Annie đang chờ bé nói tiếp…". */
  waitingForChild: void;
  /** Model từ chối trả lời (RESPONSE_REJECTED / nội dung bị chặn): UI hiện tín hiệu trung tính, không báo lỗi đáng sợ. */
  safetyRedirect: void;
  error: { code: VoiceErrorCode; message: string };
}

export interface VoiceSession {
  readonly mode: "live" | "mock";
  /** Xin mic, kết nối. Gọi trong handler của cú chạm (user gesture) để AudioContext được phép phát. */
  start(): Promise<void>;
  stop(): void;
  /** Bé chạm để ngắt lời Annie: dừng tiếng ngay, phát `interrupted`, quay về nghe. Không làm gì nếu Annie không nói. */
  interrupt(): void;
  /** Dùng cho kết quả quiz (`quizResultMessage`) & ô gõ ở chế độ mock. */
  sendText(text: string): void;
  on<K extends keyof VoiceEvents>(ev: K, cb: (p: VoiceEvents[K]) => void): () => void;
}
