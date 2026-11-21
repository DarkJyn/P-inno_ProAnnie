// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../app/api/live-token/route";

const get = (headers: Record<string, string>) => GET(new Request("http://localhost/api/live-token", { headers }));

describe("GET /api/live-token — abuse guards (#4)", () => {
  beforeEach(() => vi.stubEnv("GEMINI_API_KEY", ""));
  afterEach(() => vi.unstubAllEnvs());

  it("403 for a cross-origin Origin", async () => {
    const res = await get({ "x-forwarded-for": "203.0.113.1", origin: "https://evil.example" });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "forbidden_origin" });
  });

  it("same-origin passes; 429 after 6 requests/min from one IP", async () => {
    const h = { "x-forwarded-for": "203.0.113.2", origin: "http://localhost" };
    for (let i = 0; i < 6; i++) {
      const r = await get(h);
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ mock: true });
    }
    const res = await get(h);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toMatch(/^\d+$/);
    expect((await get({ "x-forwarded-for": "203.0.113.3" })).status).toBe(200);
  });
});
