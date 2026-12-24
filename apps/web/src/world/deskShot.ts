/**
 * Trạng thái của /talk (giọng nói, câu trả lời, bài làm) → cảnh trên bàn (DeskShot) và trạng thái cốc nói chuyện.
 * Hàm THUẦN: không React, không three, không DOM.
 */
import type { StageScript } from "@proannie/edukit/stage";
import { DIORAMA_TARGETS } from "../../../../packages/edukit/src/diorama/vocab";
import { CAT_GUIDE, HOUSE_GUIDE } from "@/howto/drawGuides";
import { finalizeGuide } from "@/howto/finalize";
import { STAR_GUIDE } from "@/howto/mockGuides";
import type { HowtoGuide } from "@/howto/schema";
import { canAnswer, type PlayerState } from "@/lessons/player";
import type { LessonDemo } from "@/lessons/useLesson";
import type { VoiceState } from "@/voice/types";
import type { CupMode, DeskShot, MenuKey } from "./desk/types";

/** Món bài làm trên bàn → mã bài trong src/lessons. */
export const MENU_LESSON = { "draw-cat": "cat", "draw-house": "house", "fold-star": "star" } as const;
/** Món câu hỏi trên bàn → câu gửi cho Annie (trùng MOCK_SAMPLE_QUESTIONS). */
export const MENU_ASK = {
  "ask-rain": "Vì sao trời mưa?",
  "ask-sum": "3 cộng 2 bằng mấy?",
  "ask-plant": "Cây lớn lên như thế nào?",
} as const;

export function menuFor(lessonIds: readonly string[]): MenuKey[] {
  const lessons = (Object.keys(MENU_LESSON) as (keyof typeof MENU_LESSON)[]).filter((k) => lessonIds.includes(MENU_LESSON[k]));
  return [...lessons, ...(Object.keys(MENU_ASK) as (keyof typeof MENU_ASK)[])];
}

const RAW = { star: STAR_GUIDE, cat: CAT_GUIDE, house: HOUSE_GUIDE } as const;
const cache = new Map<string, HowtoGuide | null>();
/** Luôn trả cùng một đối tượng cho cùng mã, để cảnh không tưởng là bài mới. */
export function guideById(id: string): HowtoGuide | null {
  if (!cache.has(id)) cache.set(id, id in RAW ? finalizeGuide(RAW[id as keyof typeof RAW]) : null);
  return cache.get(id) ?? null;
}

/**
 * Bé chọn sai vật trong cảnh: các nhịp (từ 1) diễn lại, kết thúc ở nhịp cuối để câu đố đủ vật như cũ.
 * Rỗng khi câu đố không nằm trong cảnh (khối đáp án đã được đếm lại bởi chính sân khấu).
 */
export function replayBeats(script: StageScript | null): number[] {
  if (script?.quiz?.mode !== "scene") return [];
  const target = script.quiz.choices.find((c) => c.correct)?.target;
  const when = (target && DIORAMA_TARGETS[target]?.when) || [];
  const at = script.beats.findIndex((b) => b.fx?.some((fx) => when.includes(fx))) + 1;
  const last = script.beats.length;
  if (!at) return [last];
  return [...new Set([Math.max(1, at - 1), at]), last];
}

export interface DeskInput {
  menu: MenuKey[];
  /** Câu trả lời đang bày trên bàn; null = bàn ở nhà. `id` đổi khi có kế hoạch mới. */
  answer: { id: number; script: StageScript | null; beat: number | null; quizOpen: boolean } | null;
  /** Bài đang làm; có bài thì bỏ qua `answer`. */
  lesson: { state: PlayerState; demo: LessonDemo | null; thinking: boolean } | null;
  voice: { ready: boolean; voiceState: VoiceState; childTurn: boolean; handsFreeAwake: boolean; error: boolean; reviewing?: boolean };
}

export interface DeskView {
  shot: DeskShot;
  cup: CupMode;
}

/** Lượt của bé trong bài: Annie đã nói xong phần của mình. */
export const childsTurn = (s: PlayerState): boolean => s.phase === "waiting" || (s.audioDone && canAnswer(s));

function lessonShot(s: PlayerState, demo: LessonDemo | null): DeskShot {
  const { lesson, phase, part, index } = s;
  const turn = childsTurn(s) ? "child" : "annie";
  const show = (prop: string, adult = false, glad = false): DeskShot => ({ type: "show", prop, glad, turn, adult });
  const board = (guide: HowtoGuide, from: number, to: number, adult: boolean, d: LessonDemo | null): DeskShot => ({
    type: "board",
    lessonId: lesson.id,
    guide,
    from,
    to,
    cue: d?.cue ?? null,
    slow: d?.slow ?? false,
    turn,
    adult,
  });
  if (phase === "intro") return show(lesson.picture);
  if (phase === "ending" || phase === "share" || phase === "bye") return show(lesson.picture, false, true);
  if (part === "material") {
    const m = lesson.materials[index];
    if (!m) return show(lesson.picture);
    const g = m.guide && guideById(m.guide.guideId);
    return g ? board(g, m.guide!.step, m.guide!.step, !!m.adult, null) : show(m.picture, !!m.adult);
  }
  const step = lesson.steps[index];
  if (!step) return show(lesson.picture);
  const guide = step.show.type === "guide" ? guideById(step.show.guideId) : null;
  if (step.show.type !== "guide" || !guide) return show(step.picture, !!step.adult);
  const prev = lesson.steps[index - 1]?.show;
  return board(guide, prev?.type === "guide" ? prev.step + 1 : 0, step.show.step, !!step.adult, demo);
}

function cupOf({ lesson, voice }: DeskInput): CupMode {
  // Trong bài, cốc = xin giúp: sáng khi tới lượt bé.
  if (lesson) return lesson.thinking ? "busy" : childsTurn(lesson.state) ? "invite" : "off";
  if (voice.error) return "invite";
  // Đang xem lại sau khi chọn sai: cốc tắt, bé chỉ việc nhìn.
  if (voice.reviewing) return "off";
  if (!voice.ready) return "busy";
  if (voice.childTurn || (voice.handsFreeAwake && voice.voiceState === "listening")) return "listening";
  if (voice.voiceState === "connecting" || voice.voiceState === "thinking") return "busy";
  return voice.voiceState === "speaking" ? "off" : "invite";
}

export function deskView(input: DeskInput): DeskView {
  const { lesson, answer, menu } = input;
  const shot: DeskShot = lesson
    ? lessonShot(lesson.state, lesson.demo)
    : answer
      ? { type: "stage", id: answer.id, script: answer.script, beat: answer.beat, quizOpen: answer.quizOpen }
      : { type: "home", menu };
  return { shot, cup: cupOf(input) };
}
