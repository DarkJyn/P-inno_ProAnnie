// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const handleTurn = vi.fn(async () => ({ kind: "say", say: "x", heard: "", stats: {} }));
vi.mock("@/server/turn", () => ({ handleTurn }));
const { POST } = await import("../../app/api/turn/route");

let ip = 0;
const post = (body: object, origin = "http://localhost") =>
  POST(new Request("http://localhost/api/turn", { method: "POST", headers: { "Content-Type": "application/json", Origin: origin, Host: "localhost", "X-Forwarded-For": `10.0.0.${++ip}` }, body: JSON.stringify(body) }));

describe("POST /api/turn", () => {
  beforeEach(() => {
    handleTurn.mockClear();
    vi.stubEnv("GEMINI_API_KEY", "k");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_TURN", "1");
  });
  afterEach(() => vi.unstubAllEnvs());
  it("production không cờ → 404, có cờ → 200", async () => {
    expect((await post({ text: "a" })).status).toBe(200);
    vi.stubEnv("NEXT_PUBLIC_TURN", "");
    expect((await post({ text: "a" })).status).toBe(404);
  });
  it("bản công khai chỉ gửi lời bé tới Google: có khóa Jev cũng không dùng", async () => {
    vi.stubEnv("TYPESAFE_API_KEY", "t");
    await post({ text: "a", noVoice: true });
    expect(handleTurn.mock.calls[0]).toMatchObject([{ noVoice: true }, { jev: undefined }]);
    vi.stubEnv("NODE_ENV", "development");
    await post({ text: "a" });
    expect((handleTurn.mock.calls as unknown as [unknown, { jev?: unknown }][])[1]![1].jev).toBeTypeOf("function");
  });
  it("khác origin → 403", async () => expect((await post({ text: "a" }, "https://evil.example")).status).toBe(403));
  it("chuyển last và packs; quá cỡ thì 400", async () => {
    const last = { question: "Con mèo ăn gì?", answer: "Cá." };
    expect((await post({ text: "a", last, packs: ["animals"] })).status).toBe(200);
    expect(handleTurn.mock.calls[0]).toMatchObject([{ last, packs: ["animals"] }, {}]);
    expect((await post({ text: "a", packs: Array(13).fill("a") })).status).toBe(400);
    expect((await post({ text: "a", packs: ["a".repeat(25)] })).status).toBe(400);
    expect((await post({ text: "a", last: { question: "a".repeat(301), answer: "b" } })).status).toBe(400);
  });
});
