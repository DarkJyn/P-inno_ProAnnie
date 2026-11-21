// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { isAllowedOrigin, readJsonCapped } from "@/server/guard";

afterEach(() => vi.unstubAllEnvs());

describe("isAllowedOrigin", () => {
  const req = (h: Record<string, string>, url = "http://localhost:3000/api/x") => new Request(url, { headers: h });

  it("no Origin header (same-origin GET, curl, server) → allowed", () => {
    expect(isAllowedOrigin(req({}))).toBe(true);
  });
  it("Origin matching Host → allowed; other origin or 'null' → refused", () => {
    expect(isAllowedOrigin(req({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe(true);
    expect(isAllowedOrigin(req({ origin: "https://evil.example", host: "localhost:3000" }))).toBe(false);
    expect(isAllowedOrigin(req({ origin: "null", host: "localhost:3000" }))).toBe(false);
    expect(isAllowedOrigin(req({ origin: "not a url", host: "localhost:3000" }))).toBe(false);
  });
  it("falls back to the request URL host when there is no Host header", () => {
    expect(isAllowedOrigin(req({ origin: "http://localhost:3000" }))).toBe(true);
    expect(isAllowedOrigin(req({ origin: "http://localhost:4000" }))).toBe(false);
  });
  it("NEXT_PUBLIC_APP_ORIGIN (comma list) is also accepted", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ORIGIN", "https://annie.example, https://www.annie.example/");
    expect(isAllowedOrigin(req({ origin: "https://www.annie.example", host: "internal:8080" }))).toBe(true);
    expect(isAllowedOrigin(req({ origin: "https://other.example", host: "internal:8080" }))).toBe(false);
  });
});

describe("readJsonCapped", () => {
  const post = (body: string, h: Record<string, string> = {}) =>
    new Request("http://localhost/api/x", { method: "POST", body, headers: h });

  it("parses JSON under the cap", async () => {
    expect(await readJsonCapped(post('{"a":1}'), 4096)).toEqual({ ok: true, value: { a: 1 } });
  });
  it("Content-Length over the cap → 413 without reading", async () => {
    const r = await readJsonCapped(post("{}", { "content-length": "5000" }), 4096);
    expect(r).toMatchObject({ ok: false, status: 413 });
  });
  it("actual body over the cap (lying/missing Content-Length) → 413", async () => {
    const big = JSON.stringify({ s: "x".repeat(5000) });
    expect(await readJsonCapped(post(big), 4096)).toMatchObject({ ok: false, status: 413 });
    // multi-byte: 2000 'ư' = 4000 bytes + wrapper > 4096
    expect(await readJsonCapped(post(JSON.stringify({ s: "ư".repeat(2100) })), 4096)).toMatchObject({ ok: false, status: 413 });
  });
  it("invalid JSON / empty → 400", async () => {
    expect(await readJsonCapped(post("{oops"), 4096)).toMatchObject({ ok: false, status: 400 });
    expect(await readJsonCapped(post(""), 4096)).toMatchObject({ ok: false, status: 400 });
  });
});
