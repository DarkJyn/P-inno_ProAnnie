import type { VoiceState } from "./types";

/** Tín hiệu nội bộ của phiên live → máy trạng thái thuần. */
export type VoiceSignal =
  | "start"
  | "connected"
  | "childSpoke" // có transcript của bé (đang nói / vừa nói xong)
  | "audioStart" // audio của Annie bắt đầu phát
  | "audioDrained" // hàng đợi phát rỗng
  | "turnComplete"
  | "generationComplete" // server đã sinh xong nội dung của lượt (audio có thể còn trong hàng đợi phát)
  | "waitingForInput" // model cho rằng bé chưa nói xong (waitingForInput / NEED_MORE_INPUT)
  | "interrupted"
  | "hold" // Annie đang kể một bài: hết từng đoạn chưa phải hết lượt, chưa nghe bé
  | "release" // bài đã trọn (hoặc thôi kể): hết tiếng thì tới lượt bé
  | "resumed" // vừa nối lại WebSocket (resume hoặc phiên mới): lượt đang dở coi như đã xong phía server
  | "error"
  | "stop";

export interface VoiceMachine {
  state: VoiceState;
  /** server đã báo turnComplete cho lượt hiện tại */
  turnDone: boolean;
  /** server đã báo generationComplete cho lượt hiện tại (chỉ chờ phát hết là xong lượt) */
  genDone: boolean;
  playing: boolean;
  /** Annie giữ lượt (xem "hold"): giữa hai đoạn vẫn là "speaking"/"thinking", không rơi về "listening". */
  held?: boolean;
}

export const initialMachine: VoiceMachine = { state: "idle", turnDone: true, genDone: false, playing: false };

/** Lượt của Annie coi như xong khi: hàng đợi phát đã rỗng VÀ (turnComplete hoặc generationComplete). */
const annieDone = (m: VoiceMachine) => !m.held && !m.playing && (m.turnDone || m.genDone);

export function reduceVoice(m: VoiceMachine, s: VoiceSignal): VoiceMachine {
  if (m.state === "error" && s !== "start" && s !== "stop") return m;
  switch (s) {
    case "start":
      return { state: "connecting", turnDone: true, genDone: false, playing: false };
    case "connected":
      return { ...m, state: "listening" };
    case "childSpoke":
      // Bé nói khi Annie đang nói → chờ `interrupted` từ server, không tự đổi trạng thái.
      if (m.state === "listening") return { ...m, state: "thinking", turnDone: false, genDone: false };
      return m;
    case "audioStart":
      if (m.state === "idle" || m.state === "connecting") return m;
      // Lượt mới (không đi qua childSpoke, vd sau sendText) → xoá genDone cũ; giữa lượt (rè mạng) thì giữ.
      return { ...m, state: "speaking", playing: true, turnDone: false, genDone: m.state === "speaking" ? m.genDone : false };
    case "audioDrained": {
      const n = { ...m, playing: false };
      return { ...n, state: m.state === "speaking" && annieDone(n) ? "listening" : m.state };
    }
    case "turnComplete":
      return { ...m, turnDone: true, state: !m.held && !m.playing && (m.state === "speaking" || m.state === "thinking") ? "listening" : m.state };
    case "hold":
      return { ...m, held: true };
    case "release": {
      const n = { ...m, held: false };
      return { ...n, state: (m.state === "speaking" || m.state === "thinking") && annieDone(n) ? "listening" : m.state };
    }
    case "generationComplete": {
      // Vẫn "speaking" tới khi phát hết hàng đợi; chưa có audio (đang nghĩ) thì chờ turnComplete.
      const n = { ...m, genDone: true };
      return { ...n, state: m.state === "speaking" && annieDone(n) ? "listening" : m.state };
    }
    case "waitingForInput":
      // Không kết thúc lượt của bé: quay về/giữ "listening". Annie đang phát dở thì để hàng đợi tự rỗng.
      if (m.state === "thinking" && !m.held) return { ...m, turnDone: true, state: "listening" };
      return { ...m, turnDone: true };
    case "interrupted":
      if (m.state === "idle" || m.state === "connecting") return m;
      return { ...m, playing: false, turnDone: true, genDone: false, held: false, state: "listening" };
    case "resumed": {
      // Server sẽ không gửi tiếp turnComplete/generationComplete của lượt bị cắt → coi như xong;
      // audio còn trong hàng đợi phát nốt rồi về "listening" (không kẹt "speaking"/"thinking").
      const n = { ...m, turnDone: true, genDone: true, held: false };
      if (m.state === "thinking" || (m.state === "speaking" && !m.playing)) return { ...n, state: "listening" };
      return n;
    }
    case "error":
      return { ...m, state: "error", playing: false, held: false };
    case "stop":
      return { ...initialMachine };
  }
}
