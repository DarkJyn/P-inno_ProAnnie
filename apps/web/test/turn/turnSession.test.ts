import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TurnVoiceSession } from "@/turn/turnSession";
import { LINES } from "@/packs/core";
import { PACKS } from "@/packs/registry";

const script = PACKS[0]!.lessons.mua!;
/** Giọng giả: mỗi câu đọc 100 ms. */
function setup(reply: unknown) {
  const log: string[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const voice = { say: (t: string, end?: () => void) => { log.push(`nói: ${t}`); timer = setTimeout(() => end?.(), 100); }, stop: () => clearTimeout(timer) };
  const fetchImpl = vi.fn(async () => (reply ? Response.json(reply) : new Response(null, { status: 500 })));
  const s = new TurnVoiceSession({ voice: voice as never, fetchImpl: fetchImpl as never });
  s.on("focusStep", (n) => log.push(`bước ${n}`));
  s.on("showVisual", () => log.push("hình"));
  return { s, log, fetchImpl };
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
});
