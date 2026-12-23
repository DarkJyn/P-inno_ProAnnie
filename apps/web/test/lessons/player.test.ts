// @vitest-environment node
import { describe, expect, it } from "vitest";
import { COMMON, lessonsFor } from "@/lessons";
import { advance, startLesson, type Effect, type LessonEvent, type PlayerState } from "@/lessons/player";

const [star, football] = lessonsFor(false) as [ReturnType<typeof lessonsFor>[0], ReturnType<typeof lessonsFor>[0]];

/** Chạy player như hook sẽ làm, giữ lại effect của lần gần nhất. */
class Run {
  state: PlayerState;
  effects: Effect[];
  constructor(l = football, greet = false) {
    ({ state: this.state, effects: this.effects } = startLesson(l, greet));
  }
  send(ev: LessonEvent) {
    ({ state: this.state, effects: this.effects } = advance(this.state, ev));
    return this;
  }
  audio = () => this.send({ type: "audioEnded", cue: this.state.cue });
  demo = () => this.send({ type: "demoEnded", cue: this.state.cue });
  tap = (what: "star" | "hand" | "annie" | "home") => this.send({ type: "tap", what });
  tick = (s: number) => this.send({ type: "tick", ms: s * 1000 });
  get said() {
    return this.effects.flatMap((e) => (e.type === "speak" ? [e.text] : []));
  }
  get shown() {
    return this.effects.find((e) => e.type === "demo");
  }
  toStep(n = 0) {
    while (this.state.phase === "intro" || this.state.phase === "material") this.audio();
    for (;;) {
      this.demo().audio();
      if (this.state.index === n) return this;
      this.tap("star").audio();
    }
  }
}

describe("LessonPlayer", () => {
  it("chào, mở bài, từng món đồ, rồi làm mẫu bước đầu", () => {
    const r = new Run(football, true);
    expect(r.said).toEqual([`${COMMON.hello} ${football.intro}`]);
    r.audio();
    expect(r.state).toMatchObject({ phase: "material", index: 0 });
    expect(r.said).toEqual([football.materials[0]!.say]);
    r.audio().audio();
    expect(r.state).toMatchObject({ phase: "demo", index: 0 });
    expect(r.said).toEqual([football.steps[0]!.say]);
    expect(r.shown).toMatchObject({ step: 0, slow: false });
  });

  it("không chào lại khi greet = false", () => expect(new Run().said).toEqual([football.intro]));

  it("chỉ chờ bé khi cả tiếng và làm mẫu đã xong", () => {
    const r = new Run().audio().audio().audio();
    expect(r.audio().state.phase).toBe("demo");
    expect(r.demo().state.phase).toBe("waiting");
  });

  it("chạm sao → khen → bước kế; chạm liên tục không nhảy bước", () => {
    const r = new Run().toStep(0).tap("star");
    expect(r.said).toEqual([football.steps[0]!.praise]);
    r.tap("star").tap("star");
    expect(r.effects).toEqual([]);
    r.audio();
    expect(r.state).toMatchObject({ phase: "demo", index: 1 });
  });

  it("bé đã biết làm: chạm sao ngay khi Annie làm mẫu", () => {
    const r = new Run().audio().audio().audio();
    expect(r.tap("star").state.phase).toBe("praise");
  });

  it("tiếng cũ kết thúc muộn bị bỏ qua", () => {
    const r = new Run().audio().audio().audio();
    const old = r.state.cue;
    r.tap("star");
    r.send({ type: "audioEnded", cue: old });
    expect(r.state.phase).toBe("praise");
  });

  it("chạm tay: hai gợi ý khác nhau kèm làm mẫu chậm, rồi mời ba mẹ; không đổi bước", () => {
    const r = new Run().toStep(1);
    const s = football.steps[1]!;
    expect(r.tap("hand").said).toEqual([s.hints[0]]);
    expect(r.shown).toMatchObject({ step: 1, slow: true });
    r.audio().demo();
    expect(r.tap("hand").said).toEqual([s.hints[1]]);
    r.audio().demo();
    expect(r.tap("hand").said).toEqual([COMMON.callAdult]);
    expect(r.shown).toBeUndefined();
    r.audio();
    expect(r.state).toMatchObject({ phase: "waiting", index: 1 });
  });

  it("sang bước mới thì gợi ý lại từ đầu", () => {
    const r = new Run().toStep(0).tap("hand").audio().demo().tap("star").audio().audio().demo();
    expect(r.tap("hand").said).toEqual([football.steps[1]!.hints[0]]);
  });

  it.each([
    ["quick", football, [10, 25, 45, 90]],
    ["slow", star, [25, 60, 120, 240]],
  ] as const)("im lặng (%s): chờ → làm lại → gọi ba mẹ → ngủ", (_n, l, [a, b, c, d]) => {
    const r = new Run(l).toStep(0);
    r.tick(a - 1);
    expect(r.effects).toEqual([]);
    expect(r.tick(1).said).toEqual([COMMON.waiting]);
    r.tick(500); // Annie đang nói: đồng hồ dừng
    expect(r.effects).toEqual([]);
    r.audio();
    expect(r.tick(b - a).said).toEqual([COMMON.watchAgain]);
    expect(r.shown).toMatchObject({ step: 0, slow: true });
    r.audio().demo();
    expect(r.tick(c - b).said).toEqual([COMMON.callAdult]);
    r.audio();
    expect(r.tick(d - c).said).toEqual([COMMON.sleeping]);
    expect(r.state.phase).toBe("asleep");
  });

  it("ngủ rồi chạm → làm mẫu lại đúng bước", () => {
    const r = new Run().toStep(2);
    for (const s of [10, 15, 20, 45]) r.tick(s).audio().demo();
    expect(r.state.phase).toBe("asleep");
    r.tap("annie");
    expect(r.said).toEqual([COMMON.welcomeBack]);
    expect(r.shown).toMatchObject({ step: 2 });
    r.audio().demo();
    expect(r.state).toMatchObject({ phase: "waiting", index: 2, waitedMs: 0, nudges: 0 });
  });

  it("bước cuối → kết bài, khoe ba mẹ, hết", () => {
    const r = new Run().toStep(football.steps.length - 1).tap("star").audio();
    expect(r.state.phase).toBe("ending");
    expect(r.said).toEqual([football.ending]);
    expect(r.audio().said).toEqual([COMMON.share]);
    r.audio();
    expect(r.state.phase).toBe("done");
    expect(r.effects).toEqual([{ type: "finish" }]);
  });

  it("bé nghỉ giữa chừng: chào rồi hết, không níu", () => {
    const r = new Run().toStep(1).tap("home");
    expect(r.said).toEqual([COMMON.bye]);
    r.audio();
    expect(r.effects).toEqual([{ type: "finish" }]);
  });

  it("chạm nhà lần hai → hết ngay", () => {
    const r = new Run().tap("home").tap("home");
    expect(r.effects).toEqual([{ type: "finish" }]);
  });
});
