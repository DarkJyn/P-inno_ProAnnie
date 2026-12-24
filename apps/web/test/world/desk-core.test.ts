// @vitest-environment node
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CameraRig, cornersOf, fitCamera } from "@/world/desk/camera";
import { gripGeometry } from "@/world/desk/annieParts/bodyShape";
import { blink } from "@/world/desk/annieParts/acting";
import { HELD_AT, HELD_HOP, createDeskAnnie } from "@/world/desk/annie";
import { ANNIE_CUP, CUP, findSpot, looseString } from "@/world/desk/controls";
import { thinShadows } from "@/world/desk/kit";
import { LIP_PAD, MIN_TOUCH, hull, layoutOf, lipHeight, lipInset, overlapDepth, tidyHotspots } from "@/world/desk/layout";
import { BUDGET, createLoadMeter, createQuality, qualityFor, sharpRatio } from "@/world/desk/quality";
import type { DeskHotspot } from "@/world/desk/types";

const SCREENS = [[1280, 800], [1024, 768], [800, 1280], [390, 844], [1920, 1080], [844, 390]] as const;

describe("khung hình bàn học", () => {
  it("chọn bố cục theo khổ màn, mép bàn đủ hai dòng chữ", () => {
    expect(layoutOf(1280, 800)).toBe("wide");
    expect(layoutOf(800, 1280)).toBe("tall");
    expect(layoutOf(390, 844)).toBe("slim");
    for (const [w, h] of SCREENS) expect(lipHeight(w, h)).toBeGreaterThanOrEqual(64);
  });

  it("rãnh câu nói: điện thoại sát hai mép, vẫn đủ rộng cho chữ sau khi lùi vào", () => {
    expect(lipInset(390)).toBe(14);
    for (const [w] of SCREENS) expect(w - 2 * (lipInset(w) + LIP_PAD)).toBeGreaterThan(w * 0.68);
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

  it("màn hình thưa điểm ảnh được vẽ dư, có trần diện tích, không bao giờ dưới độ nét gốc", () => {
    expect(sharpRatio(1, 0, 1280 * 800)).toBe(2);
    expect(sharpRatio(1, 0, 1920 * 1080)).toBeGreaterThan(1.4);
    expect(sharpRatio(1, 0, 3840 * 2160)).toBe(1);
    expect(sharpRatio(2, 0, 800 * 1280)).toBe(2);
    expect(sharpRatio(1, 2, 1280 * 800)).toBe(1);
  });

  it("máy chậm bỏ phần vẽ dư trước khi giảm bóng", () => {
    const seen: { pixelRatio: number; shadowSize: number }[] = [];
    const q = createQuality((x) => seen.push(x));
    q.resize(1280, 800);
    for (let i = 0; i < 400; i++) q.sample(50);
    expect(seen.slice(0, 3).map((x) => [x.pixelRatio, x.shadowSize])).toEqual([[1.5, 2048], [1, 2048], [1, 1024]]);
  });
});

describe("ngân sách vẽ", () => {
  it("đồng hồ giữ khung nặng nhất và báo khi vượt", () => {
    const m = createLoadMeter();
    expect(m.add(100, 150_000)).toBe(true);
    expect(m.add(90, 140_000)).toBe(false);
    expect(m.over()).toBe(false);
    m.add(80, BUDGET.triangles + 1);
    expect(m.text()).toBe(`100 lệnh, ${BUDGET.triangles + 1} tam giác VƯỢT`);
    m.reset();
    expect(m.over()).toBe(false);
  });

  it("bóng đổ vẽ lưới thưa rồi trả lại lưới đầy đủ", () => {
    const g = new THREE.SphereGeometry(1, 64, 48);
    const full = g.index!.count;
    const m = new THREE.Mesh(g);
    m.castShadow = true;
    thinShadows(m);
    const draw = (k: "onBeforeShadow" | "onAfterShadow") => (m[k] as unknown as () => void)();
    expect(g.drawRange).toMatchObject({ start: 0, count: full });
    draw("onBeforeShadow");
    expect(g.drawRange.start).toBe(full);
    expect(g.drawRange.count).toBeLessThan(full * 0.7);
    expect(g.index!.count).toBe(full + g.drawRange.count);
    draw("onAfterShadow");
    expect(g.drawRange).toMatchObject({ start: 0, count: full });
  });

  it("Annie kể cả bóng chỉ chiếm một phần ba ngân sách", () => {
    const annie = createDeskAnnie();
    let sum = 0;
    annie.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const { drawRange, index } = m.geometry;
      sum += Math.min(drawRange.count, index!.count) / 3;
      if (!m.castShadow) return;
      (m.onBeforeShadow as unknown as () => void)();
      sum += Math.min(m.geometry.drawRange.count, index!.count) / 3;
      (m.onAfterShadow as unknown as () => void)();
    });
    annie.dispose();
    expect(sum).toBeLessThan(BUDGET.triangles / 3);
  }, 30_000);
});

describe("tay Annie cầm cốc", () => {
  it("bàn tay ôm sát mà không lún vào thân cốc", () => {
    const cup = { radius: 0.193, slope: 0.185 };
    const p = gripGeometry(cup).attributes.position!;
    let nearest = Infinity;
    for (let i = 0; i < p.count; i++) nearest = Math.min(nearest, Math.hypot(p.getX(i), p.getZ(i)) - cup.radius - cup.slope * p.getY(i));
    expect(nearest).toBeGreaterThan(-0.002);
    expect(nearest).toBeLessThan(0.02);
  });
});

describe("Annie giương lá sen", () => {
  it("nhảy mừng vẫn giữ lá trong khoảng lõi đã chừa cho máy quay", () => {
    const annie = createDeskAnnie();
    const leaf = new THREE.Object3D();
    annie.hold(leaf);
    annie.setState("happy");
    annie.play("cheer", false, () => undefined);
    let top = 0;
    for (let t = 0; t < 4; t += 0.02) {
      annie.update(t, 0.02);
      annie.group.updateMatrixWorld(true);
      top = Math.max(top, leaf.getWorldPosition(new THREE.Vector3()).y);
    }
    annie.dispose();
    expect(top).toBeGreaterThan(1.5);
    expect(top).toBeLessThan(HELD_AT.y + HELD_HOP * 1.5);
  }, 30_000);
});

describe("dây nối hai cốc", () => {
  it("buộc ở nút hai đáy, không xuyên thành cốc nào, không chìm xuống bàn", () => {
    const upsideDown = new THREE.Quaternion(1, 0, 0, 0);
    const lying = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.5, 0.2, 0.85).normalize());
    for (const from of [[-2.2, -1], [-1.6, 0.2], [-0.4, -2.4], [1.2, -2]] as const) {
      const hers = new THREE.Matrix4().compose(new THREE.Vector3(from[0], 0.29, from[1]), upsideDown, new THREE.Vector3(1.1, 1.1, 1.1));
      const mine = new THREE.Matrix4().compose(new THREE.Vector3(0, CUP.base, 0), lying, new THREE.Vector3(1, 1, 1));
      const at = looseString(hers, mine);
      expect(at(0).distanceTo(new THREE.Vector3(0, -ANNIE_CUP * 0.42, 0).applyMatrix4(hers))).toBeLessThan(1e-6);
      expect(at(1).distanceTo(new THREE.Vector3(0, CUP.base, 0))).toBeLessThan(1e-6);
      const toHers = hers.clone().invert(), toMine = mine.clone().invert();
      for (let i = 1; i < 200; i++) {
        const p = at(i / 200);
        expect(p.y).toBeGreaterThan(0.02);
        const h = p.clone().applyMatrix4(toHers).divideScalar(ANNIE_CUP);
        h.y += 0.42;
        for (const q of [h, p.clone().applyMatrix4(toMine)]) {
          if (q.y > 0.03 && q.y < CUP.height) expect(Math.hypot(q.x, q.z)).toBeGreaterThan(0.43 + (0.215 * q.y) / CUP.height);
        }
      }
    }
  });
});

describe("mắt Annie", () => {
  it("cú chớp sập và mở gọn: quãng nửa chừng không quá hai khung hình mỗi chiều", () => {
    let half = 0, shut = 0;
    for (let t = 0; t < 3.9; t += 0.001) {
      const k = blink(t);
      if (k > 0.1 && k < 0.9) half += 0.001;
      if (k <= 0.1) shut += 0.001;
    }
    expect(shut).toBeGreaterThan(0.05);
    expect(half / 2).toBeLessThan(2 / 60);
  });
});
