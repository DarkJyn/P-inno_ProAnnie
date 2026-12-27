import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { turnEnabled } from "@/turn/enabled";
import { TurnVoiceSession } from "@/turn/turnSession";
import { LINES } from "@/packs/core";
import { PACKS } from "@/packs/registry";

const script = PACKS[0]!.lessons.mua!;
/** Giọng giả: mỗi câu đọc 100 ms. */
function setup(...replies: unknown[]) {
  const log: string[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const voice = { say: (t: string, end?: () => void) => { log.push(`nói: ${t}`); timer = setTimeout(() => end?.(), 100); }, stop: () => clearTimeout(timer) };
  const fetchImpl = vi.fn(async (_url: string, _init: RequestInit) => { const reply = replies.length > 1 ? replies.shift() : replies[0]; return reply ? Response.json(reply) : new Response(null, { status: 500 }); });
  const s = new TurnVoiceSession({ voice: voice as never, fetchImpl: fetchImpl as never });
  s.on("focusStep", (n) => log.push(`bước ${n}`));
  s.on("showVisual", () => log.push("hình"));
  s.on("shortAnswer", ({ question }) => log.push(`ngắn: ${question}`));
  const sent = (i: number) => JSON.parse(String(fetchImpl.mock.calls[i]![1].body)) as Record<string, unknown>;
  return { s, log, fetchImpl, sent };
}
const stats = { label: "in_pack", via: "library", ms: {}, usd: 0, calls: 2 };

describe("phiên theo lượt", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("đổi bước trước rồi mới đọc lời của bước đó; hỏi câu đố sau cùng", async () => {
    const { s, log } = setup({ kind: "script", script, heard: "x", stats });
    await s.start({ mic: false });
    s.sendText("vì sao trời mưa");
    await vi.advanceTimersByTimeAsync(5000);
    script.segments.forEach((seg, i) => expect(log[log.indexOf(`nói: ${seg}`) - 1]).toBe(`bước ${i + 1}`));
    expect(log[0]).toBe("hình");
    expect(log.at(-1)).toBe(`nói: ${script.plan.quiz!.question}`);
  });

  it("chọn đáp án thì khen/gợi ý ngay, không gọi máy chủ", async () => {
    const { s, log, fetchImpl } = setup({ kind: "script", script, heard: "x", stats });
    await s.start({ mic: false });
    s.sendText("vì sao trời mưa");
    await vi.advanceTimersByTimeAsync(5000);
    s.sendText("[Bé chọn: Biển — sai]");
    await vi.advanceTimersByTimeAsync(300);
    expect(log.at(-1)).toBe(`nói: ${script.hint}`);
    s.sendText("[Bé chọn: Đám mây — đúng]");
    await vi.advanceTimersByTimeAsync(300);
    expect(log.at(-1)).toBe(`nói: ${script.praise}`);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("đáp đúng rồi thì câu sau không còn bị coi là trả lời đố; máy không có giọng Việt thì báo máy chủ", async () => {
    const { s, sent } = setup({ kind: "script", script, heard: "x", stats });
    await s.start({ mic: false });
    s.sendText("vì sao trời mưa");
    await vi.advanceTimersByTimeAsync(5000);
    s.sendText("[Bé chọn: Đám mây — đúng]");
    await vi.advanceTimersByTimeAsync(300);
    s.sendText("mây ở đâu");
    await vi.advanceTimersByTimeAsync(300);
    expect(sent(1).scene).not.toHaveProperty("quiz");
    expect(sent(1).noVoice).toBe(true);
  });
  it("ngắt giữa chừng thì không đọc tiếp; máy chủ lỗi thì vẫn có lời", async () => {
    const a = setup({ kind: "script", script, heard: "x", stats });
    await a.s.start({ mic: false });
    a.s.sendText("vì sao trời mưa");
    await vi.advanceTimersByTimeAsync(150);
    a.s.interrupt();
    const n = a.log.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(a.log).toHaveLength(n);
    const b = setup(null);
    await b.s.start({ mic: false });
    b.s.sendText("vì sao trời mưa");
    await vi.advanceTimersByTimeAsync(1000);
    expect(b.log).toEqual([`nói: ${LINES.trouble}`]);
  });

  const short = { kind: "short", question: "Con hươu cao cổ ăn gì?", say: "Hươu cao cổ ăn lá cây trên cao.", heard: "x", stats };
  const told = { kind: "script", script, heard: "x", stats };
  const say = async (s: TurnVoiceSession, text: string) => {
    s.sendText(text);
    await vi.advanceTimersByTimeAsync(5000);
  };
  it("trả lời ngắn cất cảnh cũ; câu sau gửi câu vừa trả lời chứ không gửi cảnh cũ", async () => {
    const { s, log, sent } = setup(told, short, short);
    await s.start({ mic: false });
    await say(s, "vì sao trời mưa");
    await say(s, "hươu cao cổ ăn gì");
    expect(sent(1)).toHaveProperty("scene");
    expect(sent(1)).not.toHaveProperty("last");
    expect(log.slice(-2)).toEqual([`ngắn: ${short.question}`, `nói: ${short.say}`]);
    await say(s, "nó có cao không");
    expect(sent(2)).not.toHaveProperty("scene");
    expect(sent(2).last).toEqual({ question: short.question, answer: short.say });
  });
  it("bài mới xóa câu vừa trả lời", async () => {
    const { s, sent } = setup(short, told, told);
    await s.start({ mic: false });
    for (const q of ["a", "b", "c"]) await say(s, q);
    expect(sent(1)).toHaveProperty("last");
    expect(sent(2)).not.toHaveProperty("last");
  });
  it("bài không có câu đố: đọc xong về nghe, không đọc 'undefined'", async () => {
    const { quiz: _quiz, ...plan } = script.plan;
    const { s, log } = setup({ ...told, script: { ...script, plan, praise: "", hint: "" } });
    const states: string[] = [];
    s.on("state", (x) => states.push(x));
    await s.start({ mic: false });
    await say(s, "bò với trâu con nào nặng hơn");
    expect(log.at(-1)).toBe(`nói: ${script.segments.at(-1)}`);
    expect(log.join()).not.toContain("undefined");
    expect(states.at(-1)).toBe("listening");
  });
});

describe("turnEnabled", () => {
  const at = (url: string) => window.history.replaceState(null, "", url);
  afterEach(() => { vi.unstubAllEnvs(); at("/"); });
  it("bản production không cờ: ?turn=1 cũng không bật; có cờ thì bật", () => {
    vi.stubEnv("NODE_ENV", "production");
    at("/talk?turn=1");
    expect(turnEnabled()).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_TURN", "1");
    at("/talk");
    expect(turnEnabled()).toBe(true);
  });
  it("khi dev cần ?turn=1", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(turnEnabled()).toBe(false);
    at("/talk?turn=1");
    expect(turnEnabled()).toBe(true);
  });
});
