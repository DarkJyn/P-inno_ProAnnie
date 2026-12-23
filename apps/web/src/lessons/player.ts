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
  | "material"
  | "demo" // nói câu chính + làm mẫu
  | "waiting" // bé đang làm; chỉ lúc này đồng hồ im lặng mới chạy
  | "talking" // gợi ý hoặc nhắc nhẹ, xong lại chờ
  | "praise"
  | "ending"
  | "share"
  | "bye"
  | "asleep"
  | "done";

export interface PlayerState {
  lesson: Lesson;
  phase: Phase;
  /** Món đồ (material) hoặc bước hiện tại. */
  index: number;
  waitedMs: number;
  /** Số lần đã nhắc trong lượt chờ này. */
  nudges: number;
  /** Số lần bé xin giúp ở bước này. */
  helps: number;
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
  const state: PlayerState = { ...s, ...patch, cue: s.cue + 1, audioDone: false, demoDone: !demo };
  const effects: Effect[] = [{ type: "speak", text, cue: state.cue }];
  if (demo) effects.push({ type: "demo", step: state.index, slow: demo.slow, cue: state.cue });
  return { state, effects };
}

const FRESH = { waitedMs: 0, nudges: 0 };

function material(s: PlayerState, i: number): Turn {
  const m = s.lesson.materials[i];
  return m ? say(s, m.say, { phase: "material", index: i }) : step(s, 0);
}

function step(s: PlayerState, i: number): Turn {
  const st = s.lesson.steps[i];
  if (!st) return say(s, s.lesson.ending, { phase: "ending" });
  return say(s, st.say, { phase: "demo", index: i, helps: 0, ...FRESH }, { slow: false });
}

const finish = (s: PlayerState): Turn => ({ state: { ...s, phase: "done" }, effects: [{ type: "finish" }] });

export function startLesson(lesson: Lesson, greet: boolean): Turn {
  const s: PlayerState = { lesson, phase: "intro", index: 0, ...FRESH, helps: 0, audioDone: false, demoDone: true, cue: 0 };
  return say(s, greet ? `${COMMON.hello} ${lesson.intro}` : lesson.intro, {});
}

function settled(s: PlayerState): Turn {
  if (!s.audioDone || !s.demoDone) return stay(s);
  switch (s.phase) {
    case "intro":
      return material(s, 0);
    case "material":
      return material(s, s.index + 1);
    case "demo":
    case "talking":
      return stay({ ...s, phase: "waiting" });
    case "praise":
      return step(s, s.index + 1);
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
  const due = SILENCE_MS[s.lesson.steps[s.index]!.pace][s.nudges];
  if (due === undefined || waitedMs < due) return stay({ ...s, waitedMs });
  const next = { waitedMs, nudges: s.nudges + 1 };
  switch (s.nudges) {
    case 0:
      return say(s, COMMON.waiting, { phase: "talking", ...next });
    case 1:
      return say(s, COMMON.watchAgain, { phase: "talking", ...next }, { slow: true });
    case 2:
      return say(s, COMMON.callAdult, { phase: "talking", ...next });
    default:
      return say(s, COMMON.sleeping, { phase: "asleep", ...next });
  }
}

function tap(s: PlayerState, what: LessonTap): Turn {
  if (what === "home") return s.phase === "bye" ? finish(s) : say(s, COMMON.bye, { phase: "bye" });
  if (s.phase === "asleep") return say(s, COMMON.welcomeBack, { phase: "demo", ...FRESH }, { slow: false });
  if (s.phase !== "demo" && s.phase !== "waiting" && s.phase !== "talking") return stay(s);
  const st = s.lesson.steps[s.index]!;
  if (what === "star") return say(s, st.praise, { phase: "praise" });
  if (what === "hand") {
    const hint = st.hints[s.helps];
    const patch = { phase: "talking" as const, helps: s.helps + 1, ...FRESH };
    return hint ? say(s, hint, patch, { slow: true }) : say(s, COMMON.callAdult, patch);
  }
  return stay(s);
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
