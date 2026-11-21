// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, runtime } from "../../app/api/live-token/route";

describe("GET /api/live-token", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("không có GEMINI_API_KEY → { mock: true }", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ mock: true });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(runtime).toBe("nodejs");
  });
});
