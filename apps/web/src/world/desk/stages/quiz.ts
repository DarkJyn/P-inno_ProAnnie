/**
 * Hàng đáp án: 2–4 vật thật đứng trước mặt bé. Số là khối gỗ mỗi khối một màu có chấm đếm được,
 * vật là chính vật đó trên bục gỗ, chữ là khối chữ cái.
 * Đúng: khối nhảy lên, bạn khác lùi lại. Sai: lắc nhẹ rồi lùi một bước; sai hai lần thì đáp án đúng nhún nhảy gợi ý.
 */
import * as THREE from "three";
import type { StageChoice, StageQuiz } from "@proannie/edukit/stage";
import { Parts, V, contact, mix, rbox, sph } from "../kit";
import { makeProp } from "../props";
import type { DeskLayout, DeskTouchable } from "../set";
import { Actor } from "./actor";
import { BRIGHT, plinth, tone, type StageMaterials } from "./common";
import { addNumber, letterFace, numberWidth, pips, type LetterFace } from "./glyphs";
import type { Reel } from "./reel";

const HINT_AFTER = 2;
/** [bề ngang khối, khoảng cách tâm] sao cho mỗi khối ≥ 96 px trên máy nhỏ nhất của khổ đó. */
const ROW: Record<DeskLayout, [number, number]> = { wide: [1.62, 2.35], tall: [1.95, 2.7], slim: [1.98, 2.34] };

export class QuizRow {
  readonly group = new THREE.Group();
  readonly box: THREE.Box3;
  private readonly slots: { actor: Actor; holder: THREE.Group; home: THREE.Vector3; back: number; backGoal: number }[] = [];
  private readonly faces: LetterFace[] = [];
  private readonly spots: DeskTouchable[];
  private open = false;
  private solved = false;
  private wrong = 0;
  private hintAt = 0;

  constructor(
    private readonly quiz: StageQuiz,
    M: StageMaterials,
    private readonly reel: Reel,
    layout: DeskLayout,
    cx: number,
    z: number,
  ) {
    const list = quiz.choices;
    const [width, wanted] = ROW[layout];
    const gap = Math.min(wanted, (ROW[layout][1] * 3) / Math.max(3, list.length));
    const w = Math.min(width, gap - 0.3);
    list.forEach((choice, i) => {
      const x = cx + (i - (list.length - 1) / 2) * gap;
      const actor = this.build(choice, i, w, M);
      const holder = new THREE.Group();
      holder.position.set(x, 0, z);
      holder.add(actor.root);
      actor.hide();
      this.group.add(holder);
      this.slots.push({ actor, holder, home: holder.position.clone(), back: 0, backGoal: 0 });
    });
    const half = ((list.length - 1) * gap + w) / 2 + 0.12;
    const top = Math.max(...this.slots.map((s) => s.actor.size.y), 1);
    this.box = new THREE.Box3(V(cx - half, 0, z - w * 0.5), V(cx + half, top, z + w * 0.5));
    this.spots = list.map((choice, index) => ({
      id: `choice-${index}`,
      label: choice.label,
      object: this.slots[index]!.holder,
      tap: { on: "choice", choice, index },
    }));
  }

  private build(choice: StageChoice, i: number, w: number, M: StageMaterials): Actor {
    const g = new THREE.Group();
    const size = V(w, w, w);
    if (choice.number !== undefined) {
      const h = w * 1.2;
      const d = w * 0.72;
      size.set(w, h, d);
      const p = new Parts().add(rbox(w, h, d, w * 0.13, 4), tone(i), { p: [0, h / 2, 0] }, 0.14);
      const n = choice.number;
      const face = d / 2 + 0.005;
      const dots = n > 0 ? pips(n, w * 0.8, h * (n > 10 ? 0.4 : 0.34)) : { at: [], r: 0 };
      const digit = Math.min(h * (n > 10 ? 0.44 : 0.5), (w * 0.8) / numberWidth(n));
      addNumber(p, n, digit, BRIGHT, [0, h * (n > 0 ? 0.68 : 0.5), face]);
      for (const [x, y] of dots.at) p.add(sph(1, 16, 10), BRIGHT, { p: [x, h * 0.245 + y, face - dots.r * 0.12], s: [dots.r, dots.r, dots.r * 0.5] });
      p.mesh(M.paint, g);
    } else if (choice.glyph) {
      const d = w * 0.8;
      size.set(w, w, d);
      new Parts().add(rbox(w, w, d, w * 0.13, 5), tone(i), { p: [0, w / 2, 0] }, 0.14).add(rbox(w * 0.8, w * 0.8, 0.08, 0.036, 3), () => new THREE.Color(0xfdf0d4).multiplyScalar(1.22), { p: [0, w / 2, d / 2] }).mesh(M.paint, g);
      const f = letterFace(choice.glyph, w * 0.8, w * 0.8, "#2c3550");
      f.mesh.position.set(0, w / 2, d / 2 + 0.046);
      g.add(f.mesh);
      this.faces.push(f);
    } else {
      const base = 0.26;
      const r = w * 0.48;
      const p = new Parts();
      plinth(p, r, base, tone(i));
      p.mesh(M.wood, g);
      const thing = makeProp(choice.prop ?? "gift", { size: w * 0.98 });
      thing.group.position.y = base + 0.02;
      g.add(thing.group);
      size.set(Math.max(r * 2, thing.size.x), base + thing.size.y, Math.max(r * 2, thing.size.z));
    }
    contact(g, [[0, 0.04, size.x * 0.66, size.z * 0.74, 0.62]]);
    return new Actor(g, size);
  }

  get isOpen(): boolean {
    return this.open;
  }

  /** Từng khối nhảy ra; xong thì `ready` để lõi tính vùng chạm. */
  show(ready: () => void): void {
    if (this.open) return;
    this.open = true;
    for (const s of this.slots) this.reel.push(s.actor.drop(0.44, 2.4));
    this.reel.push({ dur: 0.1, end: ready });
  }

  touchables(): DeskTouchable[] {
    if (!this.open) return [];
    // đã đúng rồi: vẫn nhún khi chạm nhưng không gửi thêm kết quả
    return this.solved ? this.spots.map((s) => ({ ...s, tap: null })) : this.spots;
  }

  /** Trả về true nếu đây là lần trả lời đúng đầu tiên. */
  answer(index: number, correct: boolean): boolean {
    const slot = this.slots[index];
    if (!slot || this.solved) return false;
    if (correct) {
      this.solved = true;
      this.hintAt = 0;
      this.slots.forEach((s, i) => (s.backGoal = i === index ? -0.25 : 0.7));
      this.reel.push(slot.actor.hop(0.5, 0.85), slot.actor.hop(0.42, 0.5));
      return true;
    }
    slot.actor.shake();
    slot.backGoal = 0.6;
    if (++this.wrong >= HINT_AFTER) this.hintAt = 1e-6;
    return false;
  }

  tick(dt: number, still: boolean): void {
    for (const s of this.slots) {
      s.actor.tick(dt);
      s.back = still ? s.backGoal : mix(s.back, s.backGoal, 1 - Math.exp(-dt * 6));
      s.holder.position.z = s.home.z - s.back;
    }
    if (this.hintAt > 0 && !still) {
      this.hintAt += dt;
      if (this.hintAt > 2.2 && this.reel.idle) {
        this.hintAt = 1e-6;
        const right = this.slots[this.quiz.choices.findIndex((c) => c.correct)];
        if (right) this.reel.push(right.actor.hop(0.4, 0.32), right.actor.hop(0.4, 0.22));
      }
    }
  }

  dispose(): void {
    this.faces.forEach((f) => f.dispose());
  }
}
