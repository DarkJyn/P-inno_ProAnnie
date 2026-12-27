import type { VisualPlan } from "@proannie/contracts";

export type VoiceState = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "error";

export type VoiceErrorCode = "mic_denied" | "network" | "token" | "unknown";

export interface VoiceEvents {
  state: VoiceState;
  transcript: { role: "child" | "annie"; text: string; final: boolean };
  showVisual: VisualPlan;
  focusStep: number;
  interrupted: void;
  /** Annie trả lời một hai câu, không có hình: cất cảnh đang chiếu. */
  shortAnswer: { question: string };
  /** Lượt của bé (theo lượt): true = đang ghi âm lời bé (đã bấm mic), false = đã gửi / huỷ. */
  childTurn: boolean;
  /** Model đoán bé chưa nói xong (waitingForInput / NEED_MORE_INPUT): Annie vẫn nghe, UI hiện "Annie đang chờ bé nói tiếp…". */
  waitingForChild: void;
  /** Model từ chối trả lời (RESPONSE_REJECTED / nội dung bị chặn): UI hiện tín hiệu trung tính, không báo lỗi đáng sợ. */
  safetyRedirect: void;
  /**
   * Server huỷ (`toolCallCancellation`) đúng lời gọi `show_visual` của hình đang hiện — thường vì bé ngắt
   * lời trước khi Annie kịp giải thích. UI tự chọn: giữ hình (mặc định của useTalk) hoặc xoá/làm mờ.
   * Không phát cho id của hình cũ đã bị hình mới thay.
   */
  visualCancelled: void;
  error: { code: VoiceErrorCode; message: string };
}

export interface StartOptions {
  /** false = không chờ mic: bé hỏi bằng cú chạm thì Annie trả lời ngay, hộp xin quyền mic còn treo hay bị từ chối cũng mặc. */
  waitMic?: boolean;
  /** Mặc định true. */
  mic?: boolean;
}

export interface VoiceSession {
  readonly mode: "live" | "mock";
  /** Xin mic, kết nối. Gọi trong handler của cú chạm (user gesture) để AudioContext được phép phát. */
  /** `mic: false` = chế độ gõ chữ: không xin mic nhưng vẫn nói bằng giọng Annie (live). */
  start(opts?: StartOptions): Promise<void>;
  stop(): void;
  /**
   * Bé chạm để ngắt lời Annie: dừng tiếng ngay, phát `interrupted`, quay về nghe. Khi đang "thinking"
   * thì huỷ câu trả lời sắp tới. Không làm gì ở trạng thái khác.
   */
  interrupt(): void;
  /**
   * Hội thoại theo lượt: bé bấm mic → beginChildTurn() (Annie đang nói thì im ngay);
   * bấm lần nữa → endChildTurn() gửi lượt. Mock (gõ chữ) không dùng.
   */
  beginChildTurn(): void;
  endChildTurn(): void;
  /** Bỏ lượt đang nghe mà không chờ trả lời (bé chạm đáp án, chạm món, về nhà, ba mẹ mở tờ thông tin). Ngoài lượt: không làm gì. */
  cancelChildTurn(): void;
  /** [DEMO rảnh tay] Tự mở lượt của bé khi phát hiện tiếng nói (chỉ phiên live). */
  setAutoTurn?(on: boolean): void;
  /** Dùng cho kết quả quiz (`quizResultMessage`) & ô gõ ở chế độ mock. */
  sendText(text: string): void;
  on<K extends keyof VoiceEvents>(ev: K, cb: (p: VoiceEvents[K]) => void): () => void;
}
