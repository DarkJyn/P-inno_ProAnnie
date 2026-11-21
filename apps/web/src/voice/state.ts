import type { VoiceState } from "./types";

/** Tín hiệu nội bộ của phiên live → máy trạng thái thuần. */
export type VoiceSignal =
  | "start"
  | "connected"
  | "childSpoke" // có transcript của bé (đang nói / vừa nói xong)
  | "audioStart" // audio của Annie bắt đầu phát
  | "audioDrained" // hàng đợi phát rỗng
  | "turnComplete"
  | "interrupted"
  | "error"
  | "stop";

export interface VoiceMachine {
  state: VoiceState;
  /** server đã báo turnComplete cho lượt hiện tại */
  turnDone: boolean;
  playing: boolean;
}

export const initialMachine: VoiceMachine = { state: "idle", turnDone: true, playing: false };

export function reduceVoice(m: VoiceMachine, s: VoiceSignal): VoiceMachine {
  if (m.state === "error" && s !== "start" && s !== "stop") return m;
  switch (s) {
    case "start":
      return { state: "connecting", turnDone: true, playing: false };
    case "connected":
      return { ...m, state: "listening" };
    case "childSpoke":
      // Bé nói khi Annie đang nói → chờ `interrupted` từ server, không tự đổi trạng thái.
      if (m.state === "listening") return { ...m, state: "thinking", turnDone: false };
      return m;
    case "audioStart":
      if (m.state === "idle" || m.state === "connecting") return m;
      return { ...m, state: "speaking", playing: true, turnDone: false };
    case "audioDrained":
      return { ...m, playing: false, state: m.turnDone && m.state === "speaking" ? "listening" : m.state };
    case "turnComplete":
      return { ...m, turnDone: true, state: !m.playing && (m.state === "speaking" || m.state === "thinking") ? "listening" : m.state };
    case "interrupted":
      if (m.state === "idle" || m.state === "connecting") return m;
      return { ...m, playing: false, turnDone: true, state: "listening" };
    case "error":
      return { ...m, state: "error", playing: false };
    case "stop":
      return { ...initialMachine };
  }
}
