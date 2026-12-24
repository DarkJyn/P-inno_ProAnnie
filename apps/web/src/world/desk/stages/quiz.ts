/**
 * Hàng đáp án: 2–4 vật thật đứng trước mặt bé. Số là khối gỗ mỗi khối một màu có chấm đếm được,
 * vật là chính vật đó trên bục gỗ, chữ là khối chữ cái.
 * Đúng: khối nhảy lên, các khối kia thu lại rồi biến mất. Sai: lắc nhẹ, lùi một bước và tối đi tới hết câu đố; sai hai lần thì đáp án đúng nhún nhảy gợi ý.
 */
import * as THREE from "three";
import type { StageChoice, StageQuiz } from "@proannie/edukit/stage";
import { Parts, V, contact, mix, rbox, sph } from "../kit";
import { makeProp } from "../props";
import type { DeskLayout, DeskTouchable } from "../set";
import { Actor } from "./actor";
import { BRIGHT, plinth, tone, type StageMaterials } from "./common";
import { addNumber, letterFace, numberWidth, pips, type LetterFace } from "./glyphs";
import { pondling } from "./pondlings";
import type { Reel } from "./reel";
import { shapeSolid } from "./solids";

const HINT_AFTER = 2;
/** Khối đã thử còn chừng này màu (đỏ, lục, lam): đủ tối để biết "cái này thử rồi", vẫn đọc được số. */
const TRIED = new THREE.Color(0.4, 0.37, 0.36);
const PLAIN = new THREE.Color(1, 1, 1);

/** Làm tối riêng một khối. Vật liệu dùng chung nên phải tách bản riêng; giữ nguyên khóa chương trình để GPU không phải dịch lại. */
class Dimmer {
  private readonly kept: { mesh: THREE.Mesh; own: THREE.Material; copy: THREE.Material; base: THREE.Color }[] = [];
  private k = 0;

  constructor(root: THREE.Object3D) {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.ghost || Array.isArray(mesh.material) || !("color" in mesh.material)) return;
      const own = mesh.material;
      const copy = own.clone();
      copy.onBeforeCompile = own.onBeforeCompile;
      copy.customProgramCacheKey = own.customProgramCacheKey;
      mesh.material = copy;
      this.kept.push({ mesh, own, copy, base: (own as THREE.MeshStandardMaterial).color.clone() });
    });
  }

  tick(dt: number, still: boolean): void {
    if (this.k === 1) return;
    this.k = still || this.k > 0.995 ? 1 : mix(this.k, 1, 1 - Math.exp(-dt * 5));
    for (const { copy, base } of this.kept) (copy as THREE.MeshStandardMaterial).color.copy(PLAIN).lerp(TRIED, this.k).multiply(base);
  }

  /** Trả vật liệu gốc về chỗ cũ (ai dựng thì người đó dọn), chỉ bỏ bản riêng. */
  dispose(): void {
    for (const { mesh, own, copy } of this.kept) {
      mesh.material = own;
      copy.dispose();
    }
  }
}

/** [bề ngang khối, khoảng cách tâm] sao cho mỗi khối ≥ 96 px trên máy nhỏ nhất của khổ đó. */
const ROW: Record<DeskLayout, [number, number]> = { wide: [1.62, 2.35], tall: [1.95, 2.7], slim: [1.98, 2.34] };

export class QuizRow {
  readonly group = new THREE.Group();
  readonly box = new THREE.Box3();
  /** Khóa các vật làm đáp án. */
  readonly props: string[];
  private readonly slots: { actor: Actor; holder: THREE.Group; home: THREE.Vector3; back: number; backGoal: number; gone: number; tried?: Dimmer }[] = [];
  private readonly faces: LetterFace[] = [];
  private readonly spots: DeskTouchable[];
  private open = false;
  private solved = false;
  private winner = -1;
  private wrong = 0;
  private hintAt = 0;

  constructor(
    private readonly quiz: StageQuiz,
    M: StageMaterials,
    private readonly reel: Reel,
    layout: DeskLayout,
    private readonly cx: number,
    /** Chỗ đứng tạm theo trục z; ai biết mép trước của đồ thì gọi `place` sau. */
    z = 0,
    private readonly relative: (prop: string) => number = () => 1,
  ) {
    const list = quiz.choices;
    this.props = list.flatMap((c) => c.prop ?? []);
    const [width, wanted] = ROW[layout];
    const gap = Math.min(wanted, (ROW[layout][1] * 3) / Math.max(3, list.length));
    const w = Math.min(width, gap - 0.3);
    list.forEach((choice, i) => {
      const x = cx + (i - (list.length - 1) / 2) * gap;
      const actor = this.build(choice, i, w, gap, M);
      const holder = new THREE.Group();
      holder.position.set(x, 0, 0);
      holder.add(actor.root);
      actor.hide();
      this.group.add(holder);
      this.slots.push({ actor, holder, home: holder.position.clone(), back: 0, backGoal: 0, gone: 0 });
    });
    const widest = Math.max(w, ...this.slots.map((s) => s.actor.size.x));
    this.half = ((list.length - 1) * gap + widest) / 2 + 0.12;
    this.width = w;
    this.stand(z);
    this.spots = list.map((choice, index) => ({
      id: `choice-${index}`,
      label: choice.label,
      object: this.slots[index]!.holder,
      tap: { on: "choice", choice, index },
    }));
  }

  private readonly half: number;
  private readonly width: number;

  /** Đặt hàng đáp án trước đồ: đủ xa để đỉnh khối, nhìn từ góc `pitch`, không che chân đồ phía sau. */
  place(front: number, pitch: number): void {
    const top = Math.max(...this.slots.map((s) => s.actor.size.y), 1);
    // hàng đáp án nằm dưới tâm khung hình nên tia nhìn dốc hơn máy quay một chút
    this.stand(front + top / Math.tan(pitch + 0.12) + this.width * 0.36 + 0.6);
  }

  private stand(z: number): void {
    const top = Math.max(...this.slots.map((s) => s.actor.size.y), 1);
    for (const s of this.slots) s.holder.position.z = s.home.z = z;
    this.box.set(V(this.cx - this.half, 0, z - this.width * 0.5), V(this.cx + this.half, top, z + this.width * 0.5));
  }

  private build(choice: StageChoice, i: number, w: number, gap: number, M: StageMaterials): Actor {
    const g = new THREE.Group();
    const size = V(w, w, w);
    if (choice.number !== undefined) {
      const h = w * 1.2;
      const d = w * 0.72;
      size.set(w, h, d);
      const p = new Parts().add(rbox(w, h, d, w * 0.13, 4), tone(i), { p: [0, h / 2, 0] }, 0.14);
      const n = choice.number;
      const face = d / 2 + 0.005;
      const dots = n > 0 ? pips(n, w * (n > 10 ? 0.88 : 0.8), h * (n > 10 ? 0.44 : 0.34)) : { at: [], r: 0 };
      const digit = Math.min(h * (n > 10 ? 0.38 : 0.5), (w * 0.8) / numberWidth(n));
      addNumber(p, n, digit, BRIGHT, [0, h * (n > 10 ? 0.735 : n > 0 ? 0.68 : 0.5), face]);
      for (const [x, y] of dots.at) p.add(n > 8 ? sph(1, 12, 6) : sph(1, 16, 10), BRIGHT, { p: [x, h * (n > 10 ? 0.3 : 0.245) + y, face - dots.r * 0.12], s: [dots.r, dots.r, dots.r * 0.5] });
      p.mesh(M.paint, g);
    } else if (choice.glyph) {
      const d = w * 0.8;
      // tiếng dài ("trường") thì khối rộng thêm, chữ mới đủ to để đọc
      const bw = [...choice.glyph].length > 3 ? Math.max(w, Math.min(gap - 0.25, w * 1.3)) : w;
      size.set(bw, w, d);
      new Parts().add(rbox(bw, w, d, w * 0.13, 5), tone(i), { p: [0, w / 2, 0] }, 0.14).add(rbox(bw - w * 0.2, w * 0.8, 0.08, 0.036, 3), () => new THREE.Color(0xfdf0d4).multiplyScalar(1.5), { p: [0, w / 2, d / 2] }).mesh(M.paint, g);
      const f = letterFace(choice.glyph, bw - w * 0.2, w * 0.8, "#2c3550");
      f.mesh.position.set(0, w / 2, d / 2 + 0.046);
      g.add(f.mesh);
      this.faces.push(f);
    } else {
      const base = 0.26;
      const r = w * 0.48;
      const p = new Parts();
      plinth(p, r, base, tone(i));
      p.mesh(M.wood, g);
      const key = choice.prop ?? "gift";
      const thing = shapeSolid(key, w * 0.98, M) ?? pondling(this.quiz, choice, w * 0.94) ?? makeProp(key, { size: w * 1.06 * this.relative(key) });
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
    return this.solved ? this.spots.filter((_, i) => i === this.winner).map((s) => ({ ...s, tap: null })) : this.spots;
  }

  /** Giữa thân khối đáp án, toạ độ thế giới. */
  spot(index: number): THREE.Vector3 {
    const s = this.slots[index]!;
    return s.holder.getWorldPosition(V()).add(V(0, s.actor.size.y * 0.7, 0));
  }

  /** Trả về true nếu đây là lần trả lời đúng đầu tiên. */
  answer(index: number, correct: boolean): boolean {
    const slot = this.slots[index];
    if (!slot || this.solved) return false;
    if (correct) {
      this.solved = true;
      this.winner = index;
      this.hintAt = 0;
      this.slots.forEach((s, i) => (s.backGoal = i === index ? -0.25 : 0.35));
      this.reel.push(slot.actor.hop(0.5, 0.85), slot.actor.hop(0.42, 0.5));
      return true;
    }
    slot.actor.shake();
    slot.backGoal = 0.2;
    slot.tried ??= new Dimmer(slot.actor.body);
    if (++this.wrong >= HINT_AFTER) this.hintAt = 1e-6;
    return false;
  }

  tick(dt: number, still: boolean): void {
    for (const s of this.slots) {
      s.actor.tick(dt);
      s.tried?.tick(dt, still);
      s.back = still ? s.backGoal : mix(s.back, s.backGoal, 1 - Math.exp(-dt * 6));
      s.holder.position.z = s.home.z - s.back;
      if (this.solved && this.slots[this.winner] !== s && s.holder.visible) {
        s.gone = still ? 1 : Math.min(1, s.gone + dt / 0.45);
        s.holder.scale.setScalar(Math.max(0.001, 1 - s.gone * s.gone));
        s.holder.visible = s.gone < 1;
      }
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
    this.slots.forEach((s) => s.tried?.dispose());
    this.faces.forEach((f) => f.dispose());
  }
}
