// @vitest-environment node
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { Beat } from "@proannie/edukit/stage";
import { clearest, createNature, hoopAround } from "@/world/desk/stages/nature";
import type { Slices } from "@/world/desk/stages/nature-air";
import { Workshop } from "@/world/desk/stages/nature-build";
import { askAfter, moodAt } from "@/world/desk/stages/nature-plan";

/** Đủ cho các hàm vẽ vân gỗ chạy ở Node: mọi lệnh vẽ đều bỏ qua. */
const paper: unknown = new Proxy(() => paper, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : paper), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => paper }) };

const beat = (...fx: string[]): Beat => ({ items: [], fx });

describe("chuyện mưa: hình không chậm hơn lời", () => {
  const story = [beat("sun_shine"), beat("evaporate"), beat("cloud_form"), beat("rain")];
  it("mây sẫm dần từ nhịp trước, tới nhịp mưa thì mưa rơi trong nửa giây", () => {
    expect(moodAt("coast", story, 2).mood.dark).toBe(0);
    const brewing = moodAt("coast", story, 3);
    expect(brewing.mood.dark).toBeGreaterThan(0.5);
    expect(brewing.mood.rain).toBe(0);
    const wet = moodAt("coast", story, 4);
    expect(wet.mood.rain).toBe(1);
    expect(wet.after.rain).toBeLessThanOrEqual(0.5);
  });
  it("mưa rơi ít nhất hai giây rồi mới hỏi", () => {
    const wet = moodAt("coast", story, 4);
    expect(askAfter(wet) - wet.after.rain!).toBeGreaterThanOrEqual(2);
    expect(askAfter(moodAt("coast", story, 1))).toBeLessThan(1);
  });
});

describe("vòng đời con ếch", () => {
  it("cùng một hình lặp lại là giai đoạn sau", () => {
    const life = ["egg", "tadpole", "tadpole", "frog", "frog"].map((prop): Beat => ({ items: [], fx: [], prop }));
    expect(life.map((_, i) => moodAt("pond", life, i + 1).actor?.kind)).toEqual(["spawn", "tadpole", "legs", "froglet", "frog"]);
  });
});

describe("chọn vật để khoanh", () => {
  const at = (id: string, x: number, correct = false) => ({ id, correct, at: [x, 0] as [number, number], r: [0.5, 0.5] as [number, number] });
  it("tối đa ba vật, luôn có đáp án đúng, bỏ vật chen sát", () => {
    const picked = clearest([at("a", 0), at("sát", 0.3), at("đúng", 3, true), at("xa", 6)]).map((c) => c.id);
    expect(picked).toEqual(["a", "đúng", "xa"]);
  });
  it("ba vật trở xuống thì giữ nguyên", () => expect(clearest([at("a", 0), at("b", 0.1, true)])).toHaveLength(2));
});

describe("vòng ôm đám mây", () => {
  const puff = [[-1, 0], [1, 0], [0, 0.6], [0, -0.4], [0.9, -0.3]].map(([x, y]) => new THREE.Vector3(3 + x!, 5 + y!, 0));
  const inside = (eye: THREE.Vector3 | null) => {
    const f = hoopAround(puff, 0.25, eye);
    return puff.every((p) => {
      const k = eye ? (0.25 - eye.z) / (p.z - eye.z) : 1;
      const at = eye ? [eye.x + (p.x - eye.x) * k, eye.y + (p.y - eye.y) * k] : [p.x, p.y];
      return Math.abs((at[0]! - f.x) / f.rx) ** 2.5 + Math.abs((at[1]! - f.y) / f.ry) ** 2.5 < 0.97;
    });
  };
  it("vật nằm trọn trong vòng, kể cả khi máy quay nhìn chéo", () => {
    expect(inside(null)).toBe(true);
    expect(inside(new THREE.Vector3(-2, 7, 16))).toBe(true);
  });
});

describe("chọn sai thì xem lại", () => {
  const choices = [
    { label: "Mặt Trời", correct: false, target: "sun" },
    { label: "Đám mây", correct: true, target: "cloud" },
    { label: "Biển", correct: false, target: "sea" },
  ];
  const story = ["sun_shine", "evaporate", "cloud_form", "rain"].map((fx) => beat(fx));
  const script = { v: 1, kind: "cycle", stage: "nature", place: "coast", loop: true, gaps: [], beats: story, quiz: { question: "Mưa rơi từ đâu xuống?", mode: "scene", choices } } as const;
  const annie = { lookAt() {}, pointAt() {}, hold() {}, play() {} };
  it("vòng cất đi suốt lúc diễn lại, diễn xong mới hiện lại", { timeout: 60_000 }, () => {
    const shot = (beat: number) => ({ type: "stage", id: 71, script, beat, quizOpen: true }) as never;
    const set = createNature(shot(4), { layout: "wide", still: false, annie, onDemoEnd() {}, invalidate() {} } as never);
    let t = 0;
    const run = (s: number) => {
      for (const end = t + s; t < end; t += 0.05) set.tick(t, 0.05);
    };
    const asked = () => set.touchables().filter((x) => x.tap?.on === "choice").length;
    for (let i = 0; i < 40 && asked() < 3; i++) run(1);
    expect(asked()).toBe(3);
    set.answer!(2, false);
    run(1);
    expect(asked()).toBe(0);
    for (const n of [2, 3]) {
      set.update(shot(n));
      run(2.2);
      expect(asked()).toBe(0);
    }
    set.update(shot(4));
    run(1.5);
    expect(asked()).toBe(0);
    run(3);
    expect(asked()).toBe(3);
    // ứng dụng không diễn lại nhịp nào: không kẹt
    set.answer!(0, false);
    run(1);
    expect(asked()).toBe(0);
    run(3);
    expect(asked()).toBe(3);
    // đúng: trả về chỗ đám mây để bắn pháo giấy, các vòng tan hết, không nhận thêm đáp án
    const at = set.answer!(1, true);
    expect(at!.y).toBeGreaterThan(1);
    expect(set.answer!(1, true)).toBeNull();
    run(1.2);
    expect(asked()).toBe(0);
    const hoops: THREE.Mesh[] = [];
    set.group.traverse((o) => void ((o as THREE.Mesh).geometry?.type === "TubeGeometry" && o.renderOrder === 20 && hoops.push(o as THREE.Mesh)));
    for (const h of hoops) {
      const size = h.getWorldScale(new THREE.Vector3()).x;
      expect(size < 0.01 || !h.parent!.parent!.visible).toBe(true);
    }
    set.dispose();
  });
});

describe("dựng cảnh từng lát", () => {
  const room = () => {
    const root = new THREE.Group();
    const bench = new THREE.Group();
    root.add(bench);
    return { bench, shop: new Workshop(root, [{ group: bench, rise: true }]) };
  };
  it("không có máy vẽ vẫn dựng đủ rồi mới báo xong, vật mọc về đúng cỡ của nó", () => {
    const { bench, shop } = room();
    const house = new THREE.Group();
    house.scale.setScalar(1.15);
    function* work(): Slices<void> {
      bench.add(house);
      yield;
      bench.add(new THREE.Group());
    }
    let had = -1;
    shop.start(work(), () => (had = bench.children.length));
    shop.tick(0.04, false);
    expect(bench.children).toHaveLength(0);
    for (let i = 0; i < 60; i++) shop.tick(0.04, false);
    expect(had).toBe(2);
    expect(house.scale.x).toBeCloseTo(1.15);
  });
  it("rời cảnh giữa chừng thì vật đang chờ cũng được giải phóng và không báo xong", () => {
    const { bench, shop } = room();
    const geometry = new THREE.BufferGeometry();
    let freed = 0;
    let done = 0;
    geometry.addEventListener("dispose", () => freed++);
    function* work(): Slices<void> {
      bench.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
      yield;
    }
    shop.start(work(), () => done++);
    // qua mấy khung nhường cho món đồ nhún, rồi mới nặn
    for (let i = 0; i < 6; i++) shop.tick(0.04, false);
    shop.dispose();
    for (let i = 0; i < 40; i++) shop.tick(0.04, false);
    expect([freed, done]).toEqual([1, 0]);
  });
});
