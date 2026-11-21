// @vitest-environment node
import { describe, expect, it } from "vitest";
import { clientIp, createRateLimiter } from "@/server/rateLimit";

describe("createRateLimiter (token bucket per key)", () => {
  it("allows `capacity` requests then refuses with retryAfter", () => {
    let t = 0;
    const rl = createRateLimiter({ capacity: 3, perMinute: 3, now: () => t });
    expect([1, 2, 3].map(() => rl.take("a").ok)).toEqual([true, true, true]);
    const r = rl.take("a");
    expect(r.ok).toBe(false);
    expect(r.retryAfterSec).toBe(20); // 1 token / 20 s
  });

  it("refills over time and keys are independent", () => {
    let t = 0;
    const rl = createRateLimiter({ capacity: 2, perMinute: 6, now: () => t });
    rl.take("a");
    rl.take("a");
    expect(rl.take("a").ok).toBe(false);
    expect(rl.take("b").ok).toBe(true);
    t += 10_000; // 6/min → 1 token per 10 s
    expect(rl.take("a").ok).toBe(true);
    expect(rl.take("a").ok).toBe(false);
    t += 10 * 60_000; // long idle → capped at capacity
    expect([1, 2, 3].map(() => rl.take("a").ok)).toEqual([true, true, false]);
  });

  it("prunes idle buckets so memory stays bounded", () => {
    let t = 0;
    const rl = createRateLimiter({ capacity: 1, perMinute: 60, now: () => t, maxKeys: 10 });
    for (let i = 0; i < 50; i++) {
      rl.take(`ip${i}`);
      t += 2000;
    }
    expect(rl.size()).toBeLessThanOrEqual(10);
  });
});

describe("clientIp", () => {
  const req = (h: Record<string, string>) => new Request("http://localhost/x", { headers: h });
  it("first hop of x-forwarded-for, then x-real-ip, else 'unknown'", () => {
    expect(clientIp(req({ "x-forwarded-for": " 1.2.3.4 , 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientIp(req({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(clientIp(req({}))).toBe("unknown");
  });

  it("TRUSTED_CLIENT_IP_HEADER: uses only that header and ignores spoofable x-forwarded-for", () => {
    const prev = process.env.TRUSTED_CLIENT_IP_HEADER;
    process.env.TRUSTED_CLIENT_IP_HEADER = "CF-Connecting-IP";
    try {
      expect(clientIp(req({ "cf-connecting-ip": "9.9.9.9", "x-forwarded-for": "6.6.6.6" }))).toBe("9.9.9.9");
      expect(clientIp(req({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "7.7.7.7" }))).toBe("unknown");
    } finally {
      if (prev === undefined) delete process.env.TRUSTED_CLIENT_IP_HEADER;
      else process.env.TRUSTED_CLIENT_IP_HEADER = prev;
    }
  });
});
