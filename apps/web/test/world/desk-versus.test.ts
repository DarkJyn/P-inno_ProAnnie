// @vitest-environment node
/** Ba cách diễn so sánh: bập bênh, chạy đua, cột vạch. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { StageScript } from "@proannie/edukit/stage";
import type { DeskSetContext } from "@/world/desk/set";
import { createSet } from "@/world/desk/stages";

/** Đủ cho các hàm vẽ vân gỗ chạy ở Node: mọi lệnh vẽ đều bỏ qua. */
const paper: unknown = new Proxy(() => paper, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : paper), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => paper }) };

type By = "weight" | "speed" | "height" | "length";
const script = (by: By, a: [string, number], b: [string, number]) =>
  ({ stage: "lineup", by, items: [a, b].map(([prop, amount]) => ({ prop, units: 0, amount })), beats: [{ items: [0] }, { items: [1] }, { items: [0, 1] }], quiz: null, gaps: [] }) as unknown as StageScript;
const annie = { lookAt() {}, pointAt() {}, play() {}, hold() {} };
function open(s: StageScript, { layout = "wide", still = false, beat = 1 as number | null } = {}) {
  const ctx = { layout, still, annie, onDemoEnd() {}, invalidate() {} } as unknown as DeskSetContext;
  const shot = (n: number | null) => ({ type: "stage" as const, id: 1, script: s, beat: n, quizOpen: false });
  const set = createSet(shot(beat), ctx);
  return {
    set,
    go: (n: number) => set.update(shot(n)),
    run: (sec: number) => { for (let t = 0; t < sec; t += 1 / 30) set.tick(t, 1 / 30); },
    named: (n: string) => set.group.getObjectByName(n)!,
    x: (n: string) => set.group.getObjectByName(n)!.getWorldPosition(new THREE.Vector3()).x,
  };
}
const PAIR: Record<By, [[string, number], [string, number]]> = {
  weight: [["elephant", 4000], ["fish", 1]],
  speed: [["turtle", 0.5], ["rabbit", 40]],
  height: [["elephant", 300], ["cat", 25]],
  length: [["bus", 1100], ["car", 420]],
};
const cases = (Object.keys(PAIR) as By[]).flatMap((by) => ["wide", "tall", "slim"].map((layout) => [by, layout] as const));

describe("so sánh có số liệu", () => {
  it.each(cases)("%s trên máy %s: đồ nằm trong khung hình, trong ngân sách", (by, layout) => {
    for (const pair of [PAIR[by], [...PAIR[by]].reverse()] as [[string, number], [string, number]][]) {
      const { set } = open(script(by, ...pair), { layout, still: true, beat: 3 });
      let tris = 0;
      const box = new THREE.Box3();
      set.group.updateMatrixWorld(true);
      set.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || m.userData.ghost) return;
        tris += (m.geometry.index?.count ?? m.geometry.attributes.position!.count) / 3;
        box.expandByObject(m, true);
      });
      expect(tris).toBeGreaterThan(500);
      expect(tris).toBeLessThanOrEqual(200_000);
      const frame = set.staging.frame.clone().expandByScalar(0.06);
      expect(frame.containsBox(box), `${JSON.stringify(box)} ngoài ${JSON.stringify(frame)}`).toBe(true);
      set.dispose();
    }
  });

  it("bập bênh thăng bằng tới nhịp cuối, rồi nghiêng về bên nặng; đổi chỗ thì nghiêng ngược lại", () => {
    const [a, b] = PAIR.weight;
    const s = open(script("weight", a, b));
    s.run(3);
    s.go(2);
    s.run(3);
    expect(s.named("beam").rotation.z).toBe(0);
    s.go(3);
    s.run(5);
    const left = s.named("beam").rotation.z;
    expect(left).toBeGreaterThan(0.1);
    expect(left).toBeLessThanOrEqual((14 * Math.PI) / 180 + 1e-9);
    const t = open(script("weight", b, a), { beat: 3 });
    t.run(8);
    expect(t.named("beam").rotation.z).toBeCloseTo(-left, 6);
  });

  it.each([["từng nhịp", [1, 2, 3]], ["nhảy thẳng tới nhịp cuối", [3]]] as const)("đua, %s: con nhanh tới đích, con chậm ở sau nhưng đã đi được một đoạn", (_n, beats) => {
    const s = open(script("speed", ...PAIR.speed), { beat: beats[0]! });
    const start = s.x("item-0");
    expect(s.x("item-1")).toBeCloseTo(start, 6);
    for (const n of beats) { s.go(n); s.run(6); }
    const finish = s.named("finish").getWorldPosition(new THREE.Vector3()).x;
    expect(s.x("item-1")).toBeCloseTo(finish, 1);
    expect((s.x("item-0") - start) / (finish - start)).toBeGreaterThanOrEqual(0.25);
    expect(s.x("item-1") - s.x("item-0")).toBeGreaterThan(0.4);
  });

  it("đua sát nút vẫn thấy rõ ai trước", () => {
    const s = open(script("speed", ["cat", 48], ["dog", 38]), { still: true, beat: 3 });
    expect(s.x("item-0") - s.x("item-1")).toBeGreaterThan(0.4);
  });

  it("cột vạch: con cao hơn thật thì đứng cao hơn, thanh ngang chạm đầu nó", () => {
    // mèo ngồi vẽ cao hơn bề ngang, voi thì ngược lại: cỡ phải theo số liệu chứ không theo tranh
    const s = open(script("height", ["cat", 25], ["elephant", 300]), { still: true, beat: 3 });
    s.set.group.updateMatrixWorld(true);
    const top = (n: string) => new THREE.Box3().setFromObject(s.named(n), true).max.y;
    expect(top("item-1")).toBeGreaterThan(top("item-0") + 0.5);
    expect(new THREE.Box3().setFromObject(s.named("bar"), true).min.y).toBeCloseTo(top("item-1"), 1);
  });

  it("dài: vật dài hơn thật thì nằm dài hơn, hai vật bắt đầu từ cùng một mép", () => {
    const s = open(script("length", ...PAIR.length), { still: true, beat: 3 });
    s.set.group.updateMatrixWorld(true);
    const [bus, car] = ["item-0", "item-1"].map((n) => new THREE.Box3().setFromObject(s.named(n), true)) as [THREE.Box3, THREE.Box3];
    expect(bus.max.x).toBeGreaterThan(car.max.x + 0.5);
    expect(bus.min.x).toBeCloseTo(car.min.x, 1);
  });

  it("giảm chuyển động: tới thẳng trạng thái cuối, không cần tick", () => {
    expect(open(script("weight", ...PAIR.weight), { still: true, beat: 3 }).named("beam").rotation.z).toBeGreaterThan(0.1);
    const s = open(script("speed", ...PAIR.speed), { still: true, beat: 3 });
    expect(s.x("item-1")).toBeGreaterThan(s.x("item-0") + 0.4);
  });

  it("quay lại nhịp cũ rồi tới nhịp cuối: kết quả không đổi", () => {
    const s = open(script("weight", ...PAIR.weight), { beat: 3 });
    s.run(8);
    const z = s.named("beam").rotation.z;
    s.go(1); s.run(2); s.go(3); s.run(4);
    expect(s.named("beam").rotation.z).toBe(z);
  });
});
