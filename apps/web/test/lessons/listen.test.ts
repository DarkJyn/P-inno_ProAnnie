// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { UtteranceCutter } from "@/lessons/utterance";
import { COMMAND_MAX_SAMPLES } from "@/lessons/command";
import { understand } from "@/lessons/ear";
import { align, fragments } from "../../bench/splitSpeech";
import { toWav, withBackup } from "@/server/lessonCommand";
import { POST } from "../../app/api/lesson-command/route";

const FRAME = 320; // 20 ms
const frame = (amp: number) => Int16Array.from({ length: FRAME }, (_, i) => (i % 2 ? amp : -amp));
const feed = (c: UtteranceCutter, amp: number, ms: number) => {
  const out: Int16Array[] = [];
  for (let t = 0; t < ms; t += 20) {
    const u = c.push(frame(amp));
    if (u) out.push(u);
  }
  return out;
};

describe("cắt câu nói", () => {
  it("nói ngắn rồi im → một câu, có cả đoạn đầu", () => {
    const c = new UtteranceCutter();
    expect(feed(c, 50, 1000)).toEqual([]);
    expect(feed(c, 6000, 400)).toEqual([]);
    const [u] = feed(c, 50, 800);
    expect(u!.length / 16).toBeGreaterThan(900); // ≥ 400 ms nói + 600 ms im
    expect([...u!].filter((x) => Math.abs(x) === 6000).length / 16).toBe(400);
    expect(feed(c, 50, 2000)).toEqual([]);
  });
  it("tiếng cạch ngắn, tiếng nền → không có câu nào", () => {
    const c = new UtteranceCutter();
    feed(c, 50, 500);
    expect([...feed(c, 9000, 60), ...feed(c, 50, 1500), ...feed(c, 300, 3000)]).toEqual([]);
  });
  it("nói quá dài → bỏ, câu sau vẫn nghe được", () => {
    const c = new UtteranceCutter();
    feed(c, 50, 500);
    expect([...feed(c, 6000, 9000), ...feed(c, 50, 1500)]).toEqual([]);
    feed(c, 6000, 400);
    const [u] = feed(c, 50, 800);
    expect(u!.length).toBeLessThanOrEqual(COMMAND_MAX_SAMPLES);
  });
});

describe("hiểu lệnh", () => {
  it("trả lệnh hợp lệ; lỗi mạng, lỗi máy chủ, lệnh lạ → none", async () => {
    const as = (r: () => Promise<Response>) => understand(frame(1), r as unknown as typeof fetch);
    expect(await as(async () => Response.json({ command: "done" }))).toBe("done");
    expect(await as(async () => Response.json({ command: "xoá hết" }))).toBe("none");
    expect(await as(async () => new Response("", { status: 429 }))).toBe("none");
    expect(await as(async () => Promise.reject(new Error("mạng")))).toBe("none");
  });
});

describe("/api/lesson-command", () => {
  afterEach(() => vi.unstubAllEnvs());
  const post = (body: unknown, headers = {}) => POST(new Request("http://x/api/lesson-command", { method: "POST", headers: { host: "x", ...headers }, body: JSON.stringify(body) }));
  it("chặn khác origin, âm thanh hỏng, quá cỡ", async () => {
    expect((await post({ pcm: "AAAA" }, { origin: "http://evil" })).status).toBe(403);
    for (const pcm of [undefined, "", "không phải base64", "AAAA", 5]) expect((await post({ pcm })).status).toBe(400);
    expect((await post({ pcm: "A".repeat(400_000) })).status).toBe(413);
  });
  it("câu 5 giây vẫn vừa; không có key → none, không gọi mạng", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const pcm = Buffer.alloc(COMMAND_MAX_SAMPLES * 2).toString("base64");
    expect(await (await post({ pcm })).json()).toEqual({ command: "none" });
  });
  it("đóng gói WAV đúng đầu", () => {
    const w = toWav(Buffer.alloc(320));
    expect(w.length).toBe(364);
    expect([w.toString("latin1", 0, 4), w.toString("latin1", 8, 16), w.readUInt32LE(24), w.readUInt32LE(40)]).toEqual(["RIFF", "WAVEfmt ", 16000, 320]);
  });
});

describe("model dự phòng", () => {
  const after = <T,>(ms: number, v: T) => () => new Promise<T>((ok) => setTimeout(() => ok(v), ms));
  const bad = () => Promise.reject(new Error("503"));
  it("nhanh thì không gọi dự phòng; lỗi hoặc chậm thì gọi; cả hai hỏng thì báo lỗi", async () => {
    const second = vi.fn(after(1, "b"));
    expect(await withBackup(after(1, "a"), second, 30)).toBe("a");
    await new Promise((ok) => setTimeout(ok, 50));
    expect(second).not.toHaveBeenCalled();
    expect(await withBackup(bad, second, 1000)).toBe("b");
    expect(await withBackup(after(300, "a"), second, 10)).toBe("b");
    expect(await withBackup(after(60, "a"), bad, 10)).toBe("a");
    await expect(withBackup(bad, bad, 10)).rejects.toThrow("503");
  });
});

describe("cắt file đọc nhiều câu", () => {
  it("cắt ở mọi khoảng lặng", () => {
    const tone = (ms: number) => Array.from({ length: 24 * ms }, (_, i) => (i % 2 ? 4000 : -4000));
    const hush = (ms: number) => new Array<number>(24 * ms).fill(0);
    const f = fragments(Int16Array.from([...hush(200), ...tone(1500), ...hush(40), ...tone(500), ...hush(300), ...tone(700), ...hush(300)]), 24000);
    expect(f.map(([a, b]) => [a / 24, b / 24])).toEqual([[200, 2240], [2540, 3240]]);
  });
  it("ghép mảnh theo chữ; hai câu dính nhau thì chừa ra, không làm lệch câu sau", () => {
    const heard = ["Cửa là một hình cao cao", "chạm xuống đất.", "Chào bé. Annie là bạn máy biết nói", "Bé vẽ mái nhà nha"];
    const got = align(heard, ["Cửa là một hình cao cao, chạm xuống đất.", "Chào bé!", "Annie là bạn máy biết nói.", "Bé vẽ mái nhà nhé."]);
    expect(got[0]).toMatchObject({ from: 0, to: 2, score: 1 });
    expect(got[1]).toBeNull();
    expect(got[3]).toMatchObject({ from: 3, to: 4 });
  });
});
