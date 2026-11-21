// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { createVoiceSession } from "@/voice";

afterEach(() => vi.unstubAllGlobals());

describe("createVoiceSession: không mint token hai lần (StrictMode) (#4)", () => {
  it("hai lần gọi chồng nhau → chỉ một request /api/live-token", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ mock: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const [a, b] = await Promise.all([createVoiceSession(), createVoiceSession()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a.mode).toBe("mock");
    expect(b.mode).toBe("mock");
    expect(a).not.toBe(b);
  });

  it("sau khi request xong, lần mount mới lấy token mới", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ mock: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await createVoiceSession();
    await createVoiceSession();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
