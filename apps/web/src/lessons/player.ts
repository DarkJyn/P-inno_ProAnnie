/**
 * LessonPlayer: Annie dẫn bé qua một bài, theo nhịp của bé (spec 2026-12-23 §5.2–5.3).
 * Hàm THUẦN (trạng thái, sự kiện) → (trạng thái, việc cần làm). Không DOM, không mạng, không đồng hồ thật:
 * useLesson phát tiếng, cho Annie diễn, rồi báo lại bằng audioEnded / demoEnded / tick.
 *
 * `cue` tăng mỗi lần Annie mở lời; sự kiện kết thúc mang cue cũ (tiếng bị cắt, động tác bị thay) đều bị bỏ qua.
 */
import type { Lesson } from "@proannie/contracts";
import { COMMON } from "./common";

export type Phase =
  | "intro"
  | "demo" // nói câu chính (và làm mẫu, nếu là bước)
  | "waiting" // bé đang làm; chỉ lúc này đồng hồ im lặng mới chạy
  | "talking" // gợi ý hoặc nhắc nhẹ, xong lại chờ
  | "praise"
  | "ending"
  | "share"
  | "bye"
  | "asleep"
  | "waking"
  | "done";

export interface PlayerState {
  lesson: Lesson;
  phase: Phase;
  /** Đang lấy đồ hay đang làm bước; `index` đếm trong phần này. */
  part: "material" | "step";
  index: number;
  waitedMs: number;
  /** Số lần đã nhắc trong lượt chờ này. */
  nudges: number;
  /** Số lần bé xin giúp ở bước này. */
  helps: number;
  /** Câu đang nói là gợi ý bé vừa xin: chạm tay dồn dập không được cắt ngang nó. */
  hinting: boolean;
  /** Annie nghe được bé: đổi lời dặn "chạm" thành "nói xong rồi". */
  canTalk: boolean;
  audioDone: boolean;
  demoDone: boolean;
  cue: number;
}

export type LessonTap = "star" | "hand" | "annie" | "home";
export type LessonEvent =
  | { type: "audioEnded" | "demoEnded"; cue: number }
  | { type: "tick"; ms: number }
  | { type: "tap"; what: LessonTap };

export type Effect =
  | { type: "speak"; text: string; cue: number }
  | { type: "demo"; step: number; slow: boolean; cue: number }
  | { type: "finish" };

export interface Turn {
  state: PlayerState;
  effects: Effect[];
}

/** Mốc im lặng tính từ lúc làm mẫu xong: nhắc chờ, làm mẫu lại, gọi ba mẹ, ngủ. */
export const SILENCE_MS = {
  quick: [10_000, 25_000, 45_000, 90_000],
  slow: [25_000, 60_000, 120_000, 240_000],
} as const;

const stay = (state: PlayerState): Turn => ({ state, effects: [] });

/** Annie mở lời; `demo` khác undefined thì vừa nói vừa làm mẫu bước hiện tại. */
function say(s: PlayerState, text: string, patch: Partial<PlayerState>, demo?: { slow: boolean }): Turn {
  const state: PlayerState = { ...s, hinting: false, ...patch, cue: s.cue + 1, audioDone: false, demoDone: true };
  const effects: Effect[] = [{ type: "speak", text, cue: state.cue }];
  if (demo && state.part === "step") {
    state.demoDone = false;
    effects.push({ type: "demo", step: state.index, slow: demo.slow, cue: state.cue });
  }
  return { state, effects };
}

const FRESH = { waitedMs: 0, nudges: 0 };

/** Món đồ hoặc bước hiện tại (luôn tồn tại khi phase thuộc demo/waiting/talking/asleep/waking). */
const now = (s: PlayerState) => (s.part === "material" ? s.lesson.materials[s.index]! : s.lesson.steps[s.index]!);
const paceOf = (s: PlayerState) => (s.part === "material" ? "slow" : s.lesson.steps[s.index]!.pace);

/** Nói câu hướng dẫn hiện tại từ đầu. */
const instruct = (s: PlayerState): Turn => say(s, now(s).say, { phase: "demo", ...FRESH }, { slow: false });

function go(s: PlayerState, part: PlayerState["part"], index: number): Turn {
  if (part === "material" && index >= s.lesson.materials.length) return go(s, "step", 0);
  if (part === "step" && index >= s.lesson.steps.length) return say(s, s.lesson.ending, { phase: "ending" });
  return instruct({ ...s, part, index, helps: 0 });
}

const finish = (s: PlayerState): Turn => ({ state: { ...s, phase: "done" }, effects: [{ type: "finish" }] });

export function startLesson(lesson: Lesson, greet: boolean, canTalk = false): Turn {
  const s: PlayerState = { lesson, phase: "intro", part: "material", index: 0, ...FRESH, helps: 0, hinting: false, canTalk, audioDone: false, demoDone: true, cue: 0 };
  return say(s, greet ? `${canTalk ? COMMON.helloTalk : COMMON.hello} ${lesson.intro}` : lesson.intro, {});
}

function settled(s: PlayerState): Turn {
  if (!s.audioDone || !s.demoDone) return stay(s);
  switch (s.phase) {
    case "intro":
      return go(s, "material", 0);
    case "waking":
      return instruct(s);
    case "demo":
    case "talking":
      return stay({ ...s, phase: "waiting" });
    case "praise":
      return go(s, "step", s.index + 1);
    case "ending":
      return say(s, COMMON.share, { phase: "share" });
    case "share":
    case "bye":
      return finish(s);
    default:
      return stay(s);
  }
}

function tick(s: PlayerState, ms: number): Turn {
  if (s.phase !== "waiting") return stay(s);
  const waitedMs = s.waitedMs + ms;
  const due = SILENCE_MS[paceOf(s)][s.nudges];
  if (due === undefined || waitedMs < due) return stay({ ...s, waitedMs });
  const next = { waitedMs, nudges: s.nudges + 1 };
  switch (s.nudges) {
    case 0:
      return say(s, s.canTalk ? COMMON.waitingTalk : COMMON.waiting, { phase: "talking", ...next });
    case 1:
      return say(s, now(s).say, { phase: "talking", ...next }, { slow: true });
    case 2:
      return say(s, COMMON.callAdult, { phase: "talking", ...next });
    default:
      return say(s, COMMON.sleeping, { phase: "asleep", ...next });
  }
}

function tap(s: PlayerState, what: LessonTap): Turn {
  if (what === "home") return s.phase === "bye" ? finish(s) : say(s, COMMON.bye, { phase: "bye" });
  if (s.phase === "asleep") return say(s, COMMON.welcomeBack, { phase: "waking" });
  if (!canAnswer(s)) return stay(s);
  if (what === "annie") return s.phase === "waiting" ? instruct(s) : stay(s);
  if (what === "star") return s.part === "material" ? go(s, "material", s.index + 1) : say(s, s.lesson.steps[s.index]!.praise, { phase: "praise" });
  if (s.hinting && !s.audioDone) return stay(s);
  // Hai gợi ý, rồi mời ba mẹ, rồi quay vòng. Đi lấy đồ thì người giúp luôn là ba mẹ.
  const hint = s.part === "step" ? s.lesson.steps[s.index]!.hints[s.helps % 3] : undefined;
  const patch = { phase: "talking" as const, helps: s.helps + 1, hinting: true, ...FRESH };
  return hint ? say(s, hint, patch, { slow: true }) : say(s, COMMON.callAdult, patch);
}

/** Hai hình chạm có tác dụng: sau khi câu hướng dẫn đã nói xong, để bé bấm liên tục không bỏ qua bước nào. */
export function canAnswer(s: PlayerState): boolean {
  return s.phase === "waiting" || s.phase === "talking" || (s.phase === "demo" && s.audioDone);
}

/** Annie đã nói xong và đang chờ bé: lúc duy nhất mic được xử lý. */
export function canHear(s: PlayerState): boolean {
  return s.audioDone && canAnswer(s);
}

export function advance(s: PlayerState, ev: LessonEvent): Turn {
  if (s.phase === "done") return stay(s);
  switch (ev.type) {
    case "audioEnded":
      return ev.cue === s.cue ? settled({ ...s, audioDone: true }) : stay(s);
    case "demoEnded":
      return ev.cue === s.cue ? settled({ ...s, demoDone: true }) : stay(s);
    case "tick":
      return tick(s, ev.ms);
    case "tap":
      return tap(s, ev.what);
  }
}
