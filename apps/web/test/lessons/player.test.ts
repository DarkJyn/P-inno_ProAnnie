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
    this.audio();
    while (this.state.part === "material") this.audio().tap("star");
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
    expect(r.state).toMatchObject({ phase: "demo", part: "material", index: 0 });
    expect(r.said).toEqual([football.materials[0]!.say]);
    r.audio();
    expect(r.state.phase).toBe("waiting"); // chờ bé đi lấy đồ
    r.tap("star");
    expect(r.said).toEqual([football.materials[1]!.say]);
    r.audio().tap("star");
    expect(r.state).toMatchObject({ phase: "demo", part: "step", index: 0 });
    expect(r.said).toEqual([football.steps[0]!.say]);
    expect(r.shown).toMatchObject({ step: 0, slow: false });
  });

  it("không chào lại khi greet = false", () => expect(new Run().said).toEqual([football.intro]));

  it("chỉ chờ bé khi cả tiếng và làm mẫu đã xong", () => {
    const r = new Run().toStep(0).tap("star").audio();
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

  it("chưa nghe hết câu hướng dẫn thì sao và tay chưa có tác dụng; nghe xong thì không cần đợi hết làm mẫu", () => {
    const r = new Run().toStep(0).tap("star").audio();
    for (let i = 0; i < 10; i++) r.tap("star").tap("hand");
    expect(r.state).toMatchObject({ phase: "demo", index: 1 });
    expect(r.audio().tap("star").state.phase).toBe("praise");
  });

  it("chuẩn bị đồ: im lặng thì nhắc, nói lại món đồ, gọi ba mẹ, rồi ngủ; chạm dậy nói lại món đồ", () => {
    const r = new Run(star).audio().audio();
    const say = star.materials[0]!.say;
    expect(r.tick(25).said).toEqual([COMMON.waiting]);
    expect(r.audio().tick(35).said).toEqual([say]);
    expect(r.audio().tick(60).said).toEqual([COMMON.callAdult]);
    expect(r.audio().tick(120).said).toEqual([COMMON.sleeping]);
    expect(r.audio().tap("annie").said).toEqual([COMMON.welcomeBack]);
    expect(r.audio().said).toEqual([say]);
    expect(r.audio().state).toMatchObject({ phase: "waiting", part: "material", index: 0 });
    expect(r.tap("hand").said).toEqual([COMMON.callAdult]);
  });

  it("chạm Annie khi đang chờ → nói lại câu hướng dẫn và làm mẫu lại", () => {
    const r = new Run().toStep(1).tap("annie");
    expect(r.said).toEqual([football.steps[1]!.say]);
    expect(r.shown).toMatchObject({ step: 1 });
    r.audio().demo();
    expect(r.state).toMatchObject({ phase: "waiting", index: 1 });
  });

  it("chạm tay liên tục: không cắt ngang gợi ý, không đốt hết lượt giúp", () => {
    const r = new Run().toStep(1);
    for (let i = 0; i < 5; i++) r.tap("hand");
    expect(r.state.helps).toBe(1);
    r.audio().demo().tap("hand").audio().demo().tap("hand").audio();
    expect(r.tap("hand").said).toEqual([football.steps[1]!.hints[0]]); // hết vòng thì quay lại gợi ý đầu
  });

  it("tiếng cũ kết thúc muộn bị bỏ qua", () => {
    const r = new Run().toStep(0);
    r.tap("annie");
    const old = r.state.cue;
    r.audio().tap("star");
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
    expect(r.tick(b - a).said).toEqual([l.steps[0]!.say]);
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
    r.audio();
    expect(r.said).toEqual([football.steps[2]!.say]);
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
