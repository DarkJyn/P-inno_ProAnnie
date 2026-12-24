// @vitest-environment node
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CameraRig, cornersOf, fitCamera } from "@/world/desk/camera";
import { findSpot } from "@/world/desk/controls";
import { MIN_TOUCH, hull, layoutOf, lipHeight, overlapDepth, tidyHotspots } from "@/world/desk/layout";
import { qualityFor } from "@/world/desk/quality";
import type { DeskHotspot } from "@/world/desk/types";

const SCREENS = [[1280, 800], [1024, 768], [800, 1280], [390, 844], [1920, 1080], [844, 390]] as const;

describe("khung hình bàn học", () => {
  it("chọn bố cục theo khổ màn, mép bàn đủ hai dòng chữ", () => {
    expect(layoutOf(1280, 800)).toBe("wide");
    expect(layoutOf(800, 1280)).toBe("tall");
    expect(layoutOf(390, 844)).toBe("slim");
    for (const [w, h] of SCREENS) expect(lipHeight(w, h)).toBeGreaterThanOrEqual(64);
  });

  it("máy quay thấy trọn mọi điểm, đúng trong lề, và đứng sát nhất có thể", () => {
    const box = new THREE.Box3(new THREE.Vector3(-5, 0, -2), new THREE.Vector3(3, 6, 4));
    for (const [w, h] of SCREENS) {
      for (const pitch of [0.1, 0.35, 0.62]) {
        const insets = { top: 20, right: 60, bottom: lipHeight(w, h) + 10, left: 14 };
        const rig = new CameraRig();
        rig.resize(w, h, 30);
        rig.aim(fitCamera(cornersOf(box), { width: w, height: h, fov: 30, pitch, insets }), true);
        const pts = cornersOf(box).map((p) => rig.toScreen(p));
        const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]);
        expect(Math.min(...x)).toBeGreaterThanOrEqual(insets.left - 0.5);
        expect(Math.max(...x)).toBeLessThanOrEqual(w - insets.right + 0.5);
        expect(Math.min(...y)).toBeGreaterThanOrEqual(insets.top - 0.5);
        expect(Math.max(...y)).toBeLessThanOrEqual(h - insets.bottom + 0.5);
        const slackX = w - insets.left - insets.right - (Math.max(...x) - Math.min(...x));
        const slackY = h - insets.top - insets.bottom - (Math.max(...y) - Math.min(...y));
        expect(Math.min(slackX, slackY)).toBeLessThan(1);
      }
    }
  });

  it("lò xo máy quay không vọt quá đích dù đổi đích liên tục", () => {
    const rig = new CameraRig();
    rig.resize(1280, 800, 28);
    const pose = (x: number) => ({ position: new THREE.Vector3(x, 5, 20), pitch: 0.3, yaw: 0 });
    rig.aim(pose(0), true);
    for (let i = 0; i < 40; i++) {
      rig.aim(pose(i % 2 ? 10 : -10), false);
      rig.update(0, 0.016, true);
      expect(Math.abs(rig.live.position.x)).toBeLessThanOrEqual(10);
    }
    for (let i = 0; i < 200; i++) rig.update(0, 0.016, true);
    expect(rig.live.position.x).toBeCloseTo(10, 2);
  });
});

describe("vùng chạm", () => {
  const spot = (id: string, x: number, y: number, w: number, h: number): DeskHotspot => ({ id, label: id, tap: { on: "annie" }, x, y, w, h });

  it("ít nhất 64 px, không đè nhau, nằm trong vùng cho phép", () => {
    const area = { x: 0, y: 0, w: 800, h: 700 };
    const out = tidyHotspots([spot("a", 100, 100, 200, 200), spot("b", 280, 150, 200, 120), spot("c", 780, 10, 60, 20), spot("d", 300, 250, 30, 30), spot("ngoài", 900, 0, 50, 50)], area);
    expect(out.map((s) => s.id)).toEqual(["a", "b", "c", "d"]);
    for (const s of out) {
      expect(Math.min(s.w, s.h)).toBeGreaterThanOrEqual(MIN_TOUCH);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x + s.w).toBeLessThanOrEqual(area.w + 0.01);
    }
    for (const a of out) for (const b of out) {
      if (a === b) continue;
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      expect(Math.min(ox, oy)).toBeLessThanOrEqual(0.02);
    }
  });

  it("tìm chỗ trống gần điểm muốn nhất mà không đè nội dung", () => {
    const block = hull([[300, 300], [700, 300], [700, 600], [300, 600]]);
    const got = findSpot(100, { x: 0, y: 200, w: 1000, h: 400 }, [320, 540], [block]);
    expect(got.depth).toBe(0);
    expect(overlapDepth({ x: got.at[0] - 50, y: got.at[1] - 50, w: 100, h: 100 }, block)).toBe(0);
    expect(got.at[0]).toBeGreaterThan(200);
  });
});

describe("thang chất lượng", () => {
  it("giảm bóng trước, giảm nét sau, không dưới 1,25 hay dưới độ nét gốc", () => {
    expect(qualityFor(0, 3).pixelRatio).toBe(2);
    expect(qualityFor(1, 2).pixelRatio).toBe(2);
    expect(qualityFor(1, 2).shadowSize).toBeLessThan(qualityFor(0, 2).shadowSize);
    expect(qualityFor(3, 2).pixelRatio).toBe(1.25);
    expect(qualityFor(3, 1).pixelRatio).toBe(1);
  });
});
