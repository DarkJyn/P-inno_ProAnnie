// @vitest-environment node
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PICTURE_CATEGORIES } from "../../../../packages/edukit/src/pictures/keys";
import { disposeProps, isSculpted, makeProp, makeProps, propKeys, propParts, propsReady } from "@/world/desk/props";

const KEYS = Object.values(PICTURE_CATEGORIES).flatMap((c) => Object.keys(c));
const mesh = (g: THREE.Object3D): THREE.Mesh => {
  let out: THREE.Mesh | null = null;
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o.visible) out = o;
  });
  return out!;
};

describe("đồ vật trên bàn", () => {
  it("vật giấy chưa tải xong vẫn có chỗ đứng đúng cỡ, tải xong thì hiện", async () => {
    const p = makeProp("train", { size: 2 });
    const box = () => new THREE.Box3().setFromObject(p.group).getSize(new THREE.Vector3());
    expect(box().y).toBeCloseTo(p.size.y, 1);
    await propsReady();
    await Promise.resolve();
    expect(mesh(p.group)).toBeTruthy();
    expect(box().y).toBeCloseTo(p.size.y, 1);
    expect(box().x).toBeCloseTo(p.size.x, 1);
  });

  it("mọi khóa tranh đều có vật, đứng trên y = 0, tâm ở gốc, gọn trong ngân sách", async () => {
    await propsReady();
    expect(KEYS.filter((k) => !propKeys().includes(k))).toEqual([]);
    const heavy: string[] = [];
    for (const k of KEYS) {
      const p = makeProp(k);
      const b = new THREE.Box3().setFromObject(p.group);
      expect(Math.abs(b.min.y), k).toBeLessThan(1e-3);
      expect(Math.abs(b.min.x + b.max.x), k).toBeLessThan(1e-2);
      expect(p.size.x, k).toBeGreaterThan(0.2);
      const g = mesh(p.group).geometry;
      for (const a of ["position", "normal", "color", "aFinish"]) expect(Array.from(g.attributes[a]!.array).every(Number.isFinite), `${k}.${a}`).toBe(true);
      const n = g.index!.count / 3;
      if (n > 5000) heavy.push(`${k} ${n}`);
    }
    expect(heavy).toEqual([]);
  }, 60_000);

  it("size đặt đúng cạnh dài nhất; khóa lạ vẫn ra một món đồ", () => {
    const p = makeProp("apple", { size: 0.5 });
    expect(Math.max(p.size.x, p.size.y)).toBeCloseTo(0.5, 5);
    expect(mesh(makeProp("không-có").group)).toBeTruthy();
  });

  it("nhiều bản dùng chung hình học, đông thì nhẹ hơn, dựng lại y hệt", () => {
    const many = makeProps("frog", 12);
    expect(new Set(many.map((p) => mesh(p.group).geometry)).size).toBe(1);
    const one = mesh(makeProp("frog").group).geometry;
    expect(mesh(many[0]!.group).geometry.index!.count).toBeLessThan(one.index!.count * 0.7);
    const before = Array.from(one.attributes.position!.array.slice(0, 300));
    disposeProps();
    expect(Array.from(propParts("frog")!.geometry.attributes.position!.array.slice(0, 300))).toEqual(before);
    expect(isSculpted("frog")).toBe(true);
  });
});
