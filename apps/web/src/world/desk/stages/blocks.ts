/** Ghép vần: khối chữ trượt khít vào nhau, dấu thanh rơi xuống đúng chỗ, rồi vật của tiếng đó hiện ra. */
import * as THREE from "three";
import type { BlocksStage, StageBase } from "@proannie/edukit/stage";
import { C, Parts, V, contact, mix, rbox, sph, ss } from "../kit";
import { Actor, countOff } from "./actor";
import { boxOf, felt, range, tone, type Show, type Stagehand } from "./common";
import { letterFace, letterMetrics } from "./glyphs";

type Hand = Stagehand & { script: StageBase & BlocksStage };

const MARKS = { "\u0301": "sac", "\u0300": "huyen", "\u0309": "hoi", "\u0303": "nga", "\u0323": "nang" } as const;
type Mark = (typeof MARKS)[keyof typeof MARKS];
const TONE_MARKS = /[\u0300\u0301\u0303\u0309\u0323]/g;
/** Bỏ thanh, giữ mũ / móc / trăng: "à" → "a", "ấ" → "â". */
export const toneless = (text: string): string => text.normalize("NFD").replace(TONE_MARKS, "").normalize("NFC");
const NAMES: Record<string, Mark> = { sắc: "sac", huyền: "huyen", hỏi: "hoi", ngã: "nga", nặng: "nang" };

/** Dấu gì, đặt trên chữ thứ mấy của tiếng. Đọc từ chính tiếng ghép xong nên luôn đúng chính tả. */
export function toneOf(word: string, name: string | null): { mark: Mark; letter: number } | null {
  let letter = -1;
  for (const ch of word.normalize("NFD")) {
    if (ch in MARKS) return { mark: MARKS[ch as keyof typeof MARKS], letter: Math.max(0, letter) };
    // dấu mũ, dấu móc, dấu trăng thuộc về chữ, không phải thanh
    if (!/[\u0300-\u036f]/.test(ch)) letter++;
  }
  const key = (name ?? "").normalize("NFC").toLowerCase().replace("dấu", "").trim();
  const mark = NAMES[key];
  const vowel = [...word.normalize("NFC")].findIndex((c) => /[aeiouyăâêôơư]/i.test(c));
  return mark && vowel >= 0 ? { mark, letter: vowel } : null;
}

/** Dấu thanh bằng khối sơn bo tròn, cao khoảng 0,3; tâm ở gốc. */
function markGeometry(p: Parts, mark: Mark, color: number): void {
  const r = 0.075;
  const tube = (pts: [number, number][]) => {
    const list = pts.map(([x, y]) => V(x, y, 0));
    const curve = list.length === 2 ? new THREE.LineCurve3(list[0]!, list[1]!) : new THREE.CatmullRomCurve3(list);
    p.add(new THREE.TubeGeometry(curve, list.length === 2 ? 1 : 24, r, 12), color);
    for (const e of [list[0]!, list[list.length - 1]!]) p.add(sph(r, 12, 9), color, { p: [e.x, e.y, e.z] });
  };
  if (mark === "sac") tube([[-0.13, -0.1], [0.13, 0.1]]);
  if (mark === "huyen") tube([[-0.13, 0.1], [0.13, -0.1]]);
  if (mark === "hoi") tube([[-0.1, 0.13], [0.02, 0.17], [0.1, 0.08], [0.02, -0.02], [0, -0.13]]);
  if (mark === "nga") tube([[-0.19, -0.05], [-0.1, 0.06], [0, 0], [0.1, -0.06], [0.19, 0.05]]);
  if (mark === "nang") p.add(sph(0.105, 20, 14), color);
}

export function createBlocks(h: Hand): Show {
  const { script, area, reel, M, focus } = h;
  const group = new THREE.Group();
  // dấu thanh có khối riêng rơi xuống sau, nên khối chữ không được mang sẵn dấu (kế hoạch hay ghi vần là "à")
  const tones = toneOf(script.word, script.tone);
  const letters = script.parts.filter((t) => !(t.toLowerCase().replace("dấu", "").trim() in NAMES));
  const parts = letters.length && tones ? letters.map(toneless) : script.parts;
  const n = parts.length;
  const side = Math.min(2.3, (area.half * 2 - 0.6) / (n + 0.6 + (n - 1) * 0.3));
  const widths = parts.map((t) => side * Math.min(1.7, 0.82 + 0.18 * [...t].length));
  const depth = side * 0.62;
  const gap = side * 0.42;
  const full = widths.reduce((a, b) => a + b, 0);
  const z = area.z + 0.2;
  const base = 0.24;
  const place = (space: number) => {
    let x = area.cx - (full + space * (n - 1)) / 2;
    return widths.map((w) => {
      const c = x + w / 2;
      x += w + space;
      return c;
    });
  };
  const apart = place(gap);
  const joined = place(0);

  // ray gỗ cho các khối trượt vào nhau
  const rail = new THREE.Group();
  const rw = full + gap * (n - 1) + 0.7;
  new Parts()
    .add(rbox(rw, base, depth + 0.7, 0.09, 4), C.oak, { p: [0, base / 2, 0] }, 0.1)
    .add(rbox(rw - 0.16, 0.16, 0.14, 0.06, 3), C.oakLight, { p: [0, base + 0.05, depth / 2 + 0.16] })
    .add(rbox(rw - 0.16, 0.16, 0.14, 0.06, 3), C.oakLight, { p: [0, base + 0.05, -depth / 2 - 0.16] })
    .mesh(M.wood, rail);
  contact(rail, [[0.05, 0.06, rw * 0.55, (depth + 0.7) * 0.7, 0.64]]);
  rail.position.set(area.cx, 0, z);
  group.add(rail);

  const faces: { dispose(): void }[] = [];
  const blocks = parts.map((text, i) => {
    const w = widths[i]!;
    const g = new THREE.Group();
    new Parts()
      .add(rbox(w, side, depth, 0.17, 6), tone(i), { p: [0, side / 2, 0] }, 0.1)
      .add(rbox(w - 0.36, side - 0.36, 0.1, 0.045, 4), (() => new THREE.Color(0xfdf0d4).multiplyScalar(1.5)), { p: [0, side / 2, depth / 2] })
      .mesh(M.paint, g);
    const f = letterFace(text, w - 0.42, side - 0.42, "#2c3550");
    f.mesh.position.set(0, side / 2 - side * 0.05, depth / 2 + 0.056);
    g.add(f.mesh);
    faces.push(f);
    const a = new Actor(g, V(w, side, depth)).at(apart[i]!, base, z).hide();
    group.add(a.root);
    return a;
  });

  // dấu thanh: tìm khối và chữ mang dấu
  let dau: Actor | null = null;
  const seat = V();
  let owner = 0;
  if (tones) {
    let index = tones.letter;
    while (owner < n - 1 && index >= [...parts[owner]!].length) index -= [...parts[owner++]!].length;
    index = Math.min(index, [...parts[owner]!].length - 1);
    const w = widths[owner]! - 0.42;
    const hh = side - 0.42;
    const m = letterMetrics(parts[owner]!, index, w / hh);
    const letter = [...parts[owner]!][index]!;
    // chữ có mũ thì dấu đứng cao hơn
    const hat = letter.normalize("NFD").length > 1;
    const middle = side / 2 - side * 0.05;
    const rise = tones.mark === "nang" ? -0.43 : hat ? 0.52 : 0.45;
    seat.set(m.x * hh, middle + rise * m.size * hh * 1.05, depth / 2 + 0.09);
    const g = new THREE.Group();
    const p = new Parts();
    markGeometry(p, tones.mark, 0xc8372a);
    p.mesh(M.paint, g);
    const s = m.size * hh * 0.95;
    g.scale.set(s, s, s);
    dau = new Actor(g, V(0.4, 0.4, 0.2)).hide();
    group.add(dau.root);
  }

  const size = Math.min(2.7, side * 1.15);
  const picture = script.prop ? Actor.prop(script.prop, { size, detail: 2 }) : null;
  const px = area.cx;
  const pz = z - depth / 2 - 1.35;
  const step = 0.55;
  const stand = new THREE.Group();
  if (picture) {
    // vật đứng phía sau, trên bục cao, ló trọn trên hàng chữ
    const lift = base + side * 0.86;
    const r = size * 0.56;
    new Parts().add(rbox(r * 2, lift, r * 1.7, 0.12, 5), C.oakLight, { p: [0, lift / 2, 0] }, 0.12).mesh(M.wood, stand);
    new Parts().add(rbox(r * 2 - 0.2, 0.07, r * 1.7 - 0.2, 0.033, 3), felt(3), { p: [0, lift + 0.012, 0] }).mesh(M.felt, stand, false);
    contact(stand, [[0.05, 0.05, r * 1.2, r * 1.05, 0.64]]);
    stand.position.set(px, 0, pz);
    // bục chỉ nhô lên cùng lúc với vật, trước đó không có hộp trống nào sau hàng chữ
    stand.visible = false;
    group.add(stand);
    picture.at(px, lift + 0.05, pz).hide();
    group.add(picture.root);
  }

  const seen = new Set<number>();
  let snapped = false;
  let marked = !dau;
  let shown = !picture;
  const bring = (i: number) => {
    if (seen.has(i)) return false;
    seen.add(i);
    reel.push({ dur: 0, end: () => focus(V(apart[i]!, base + side / 2, z + depth / 2)) }, blocks[i]!.drop(0.55, 2.8), { dur: step * 0.6 });
    return true;
  };
  const snap = () => {
    if (snapped) return;
    snapped = true;
    const from = apart.slice();
    reel.push(
      { dur: 0, end: () => focus(V(area.cx, base + side / 2, z + depth / 2)) },
      { dur: 0.75, run: (u) => blocks.forEach((b, i) => (b.root.position.x = mix(from[i]!, joined[i]!, ss(0, 1, u) * ss(0, 0.9, u)))), end: () => blocks.forEach((b) => b.thud(0.55)) },
      { dur: 0.3 },
    );
  };
  const mark = () => {
    if (marked || !dau) return;
    marked = true;
    const d = dau;
    const goal = V(joined[owner]! + seat.x, base + seat.y, z + seat.z);
    reel.push(
      {
        dur: 0.75,
        start: () => (d.root.visible = true),
        run: (u) => {
          const k = Math.min(1, u / 0.8);
          d.root.position.set(goal.x, goal.y + 2.6 * (1 - k * k), goal.z + 0.35 * (1 - k));
          d.root.scale.setScalar(Math.max(0.01, 1.5 - 0.5 * k) * Math.max(0.02, ss(0, 0.2, u)));
        },
        end: () => {
          d.thud(0.8);
          blocks[owner]!.thud(0.25);
        },
      },
      { dur: 0.3 },
    );
  };
  const reveal = () => {
    if (shown || !picture) return;
    shown = true;
    reel.push(
      { dur: 0, end: () => focus(picture.root.position.clone().add(V(0, 1, 0))) },
      {
        dur: 0.4,
        start: () => (stand.visible = true),
        run: (u) => stand.scale.set(1, Math.max(0.01, ss(0, 1, u)), 1),
      },
      picture.pop(0.6),
    );
  };

  const topY = picture ? base + side * 0.86 + picture.size.y + 0.1 : base + side + 0.2;
  return {
    group,
    box: boxOf(area.cx, Math.max(rw / 2, area.half * 0.62), topY, picture ? pz - size * 0.5 : z - depth / 2 - 0.4, z + depth / 2 + 0.4),
    pitch: 0.24,
    beat(i, count) {
      const last = i === count - 1;
      if (i < n && !last) {
        if (!bring(i)) reel.push(blocks[i]!.hop(0.42, 0.35));
        return;
      }
      range(n).forEach(bring);
      snap();
      mark();
      if (!last) return;
      if (shown) countOff(reel, blocks, 1.4, 0.3);
      reveal();
    },
    recount: () => countOff(reel, picture ? [...blocks, picture] : blocks, 2, 0.35),
    tick(_t, dt) {
      blocks.forEach((b) => b.tick(dt));
      picture?.tick(dt);
      if (!dau) return;
      dau.tick(dt);
      // dấu dính vào khối: khối nhún thì dấu nhún theo
      if (marked && dau.root.visible && reel.idle) dau.root.position.y = blocks[owner]!.root.position.y + seat.y;
    },
    dispose: () => faces.forEach((f) => f.dispose()),
  };
}
