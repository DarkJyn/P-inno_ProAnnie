// @vitest-environment node
import { describe, expect, it } from "vitest";
import { compileStage } from "@proannie/edukit/stage";
import { MOCK_SAMPLE_QUESTIONS, matchMockAnswer } from "@/voice/mockScript";
import { CAT_LESSON } from "@/lessons/drawing";
import { STAR_LESSON } from "@/lessons/star";
import { advance, startLesson, type PlayerState } from "@/lessons/player";
import { MENU_ASK, MENU_LESSON, deskView, menuFor, type DeskInput } from "@/world/deskShot";

const voice = { ready: true, voiceState: "idle" as const, childTurn: false, handsFreeAwake: false, error: false };
const base: DeskInput = { menu: ["ask-rain"], answer: null, lesson: null, voice };

const lessonAt = (state: PlayerState, extra: Partial<NonNullable<DeskInput["lesson"]>> = {}): DeskInput => ({
  ...base,
  lesson: { state, demo: null, thinking: false, ...extra },
});

/** Nói xong câu đang nói. */
const heard = (s: PlayerState) => advance(s, { type: "audioEnded", cue: s.cue }).state;
const star = (s: PlayerState) => advance(s, { type: "tap", what: "star" }).state;

describe("menuFor / MENU_*", () => {
  it("chỉ mời bài có trong kho, luôn có ba món hỏi", () => {
    expect(menuFor(["cat", "star", "khong-co"])).toEqual(["draw-cat", "fold-star", "ask-rain", "ask-sum", "ask-plant"]);
    expect(menuFor([])).toEqual(["ask-rain", "ask-sum", "ask-plant"]);
  });

  it("mã bài khớp kho bài thật, câu hỏi nằm trong kịch bản mẫu", () => {
    expect(MENU_LESSON["draw-cat"]).toBe(CAT_LESSON.id);
    expect(MENU_LESSON["fold-star"]).toBe(STAR_LESSON.id);
    for (const q of Object.values(MENU_ASK)) expect(MOCK_SAMPLE_QUESTIONS).toContain(q);
  });
});

describe("deskView — trò chuyện", () => {
  it("chưa hỏi gì → bàn có món, cốc mời", () => {
    expect(deskView(base)).toEqual({ shot: { type: "home", menu: ["ask-rain"] }, cup: "invite" });
  });

  it("có câu trả lời → sân khấu với nhịp và câu đố", () => {
    const script = compileStage(matchMockAnswer("Vì sao trời mưa?").plan!);
    const v = deskView({ ...base, answer: { id: 3, script, beat: 2, quizOpen: false }, voice: { ...voice, voiceState: "speaking" } });
    expect(v.shot).toEqual({ type: "stage", id: 3, script, beat: 2, quizOpen: false });
    expect(v.cup).toBe("off");
  });

  it.each([
    [{ voiceState: "listening" as const }, "invite"],
    [{ voiceState: "listening" as const, childTurn: true }, "listening"],
    [{ voiceState: "listening" as const, handsFreeAwake: true }, "listening"],
    [{ voiceState: "connecting" as const }, "busy"],
    [{ voiceState: "thinking" as const }, "busy"],
    [{ voiceState: "speaking" as const }, "off"],
    [{ ready: false }, "busy"],
    [{ voiceState: "error" as const, error: true }, "invite"],
  ])("cốc theo giọng nói %o → %s", (patch, cup) => {
    expect(deskView({ ...base, voice: { ...voice, ...patch } }).cup).toBe(cup);
  });
});

describe("deskView — bài làm", () => {
  it("mở bài → món của bài; lấy đồ → món đồ, tới lượt bé thì cốc (xin giúp) sáng", () => {
    let s = startLesson(CAT_LESSON, false).state;
    expect(deskView(lessonAt(s))).toEqual({ shot: { type: "show", prop: CAT_LESSON.picture, glad: false, turn: "annie", adult: false }, cup: "off" });
    s = heard(s); // → nói câu lấy đồ
    expect(deskView(lessonAt(s)).shot).toMatchObject({ type: "show", prop: CAT_LESSON.materials[0]!.picture, turn: "annie" });
    s = heard(s);
    expect(deskView(lessonAt(s))).toMatchObject({ shot: { type: "show", turn: "child" }, cup: "invite" });
    expect(deskView(lessonAt(s, { thinking: true })).cup).toBe("busy");
  });

  it("bước vẽ → sổ vẽ: đoạn from..to, cue lấy từ lần làm mẫu", () => {
    let s = star(heard(heard(startLesson(CAT_LESSON, false).state)));
    const v = deskView(lessonAt(s, { demo: { cue: s.cue, slow: true } }));
    expect(v.shot).toMatchObject({ type: "board", lessonId: CAT_LESSON.id, from: 0, to: 0, cue: s.cue, slow: true, turn: "annie", adult: false });
    s = star(heard(advance(s, { type: "demoEnded", cue: s.cue }).state));
    s = heard(s);
    expect(deskView(lessonAt(s)).shot).toMatchObject({ type: "board", from: 1, to: 1, cue: null, slow: false });
  });

  it("guide giữ nguyên tham chiếu giữa hai lần gọi (cảnh không bị dựng lại)", () => {
    const s = star(heard(heard(startLesson(CAT_LESSON, false).state)));
    const a = deskView(lessonAt(s)).shot;
    const b = deskView(lessonAt(s)).shot;
    expect(a.type === "board" && b.type === "board" && a.guide === b.guide).toBe(true);
  });

  it("đồ cần người lớn → có hình gấp giấy và cờ adult", () => {
    const s = heard(startLesson(STAR_LESSON, false).state);
    expect(deskView(lessonAt(s)).shot).toMatchObject({ type: "board", from: 0, to: 0, cue: null, adult: true });
  });

  it("kết bài → món mừng", () => {
    const s = { ...startLesson(CAT_LESSON, false).state, phase: "ending" as const };
    expect(deskView(lessonAt(s)).shot).toMatchObject({ type: "show", prop: CAT_LESSON.picture, glad: true });
  });
});
