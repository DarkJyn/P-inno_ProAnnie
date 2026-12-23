// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ANNIE_ACTIONS } from "@proannie/contracts";
import { ACTION_MS, STAND, poseFor, type Pose } from "@/world/annieMoves";

const ts = Array.from({ length: 21 }, (_, i) => i / 20);
const LIMBS = ["hipL", "hipR", "kneeL", "kneeR", "splayL", "splayR", "armL", "armR", "armFwd", "lean", "tilt", "turn", "hop"] as const;
const near = (a: Pose, b: Pose) => LIMBS.every((k) => Math.abs(a[k] - b[k]) < 0.02);

describe("động tác của Annie", () => {
  it.each(ANNIE_ACTIONS)("%s: mọi số hữu hạn, thời lượng 1–4 giây", (a) => {
    for (const t of ts) {
      const p = poseFor(a, t);
      for (const k of LIMBS) expect(Number.isFinite(p[k])).toBe(true);
    }
    expect(ACTION_MS[a]).toBeGreaterThanOrEqual(1000);
    expect(ACTION_MS[a]).toBeLessThanOrEqual(4000);
  });
  it.each(["balance", "kick", "brake", "cheer"] as const)("%s: bắt đầu và kết thúc ở tư thế đứng", (a) => {
    expect(near(poseFor(a, 0), STAND)).toBe(true);
    expect(near(poseFor(a, 1), STAND)).toBe(true);
  });
  it("balance: giữa động tác đúng một chân nhấc", () => {
    const p = poseFor("balance", 0.5);
    expect(Math.abs(p.hipL)).toBeLessThan(0.05);
    expect(p.hipR).toBeGreaterThan(0.5);
  });
  it("kick: bóng nằm yên tới lúc chạm chân, rồi lăn xa dần", () => {
    const xs = ts.map((t) => poseFor("kick", t).ball!.x);
    const hit = xs.findIndex((x) => x > xs[0]!);
    expect(hit / 20).toBeGreaterThan(0.4);
    for (let i = hit; i < xs.length; i++) expect(xs[i]!).toBeGreaterThan(xs[i - 1]!);
    expect(poseFor("kick", hit / 20).hipR).toBeGreaterThan(0);
  });
  it("helmet: mũ hạ dần và nằm trên đầu lúc xong", () => {
    expect(poseFor("helmet", 0).helmet!).toBeGreaterThan(0.5);
    expect(poseFor("helmet", 1).helmet).toBe(0);
  });
  it("sleep: nhắm mắt và giữ nguyên", () => expect(poseFor("sleep", 1).eyesShut).toBe(true));
});
