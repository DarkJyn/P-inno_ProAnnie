/**
 * Xưởng dựng tiểu cảnh từng lát mỏng, để bé chạm vào món đồ là thấy bàn chuyển động ngay chứ không đứng hình.
 *  - Nặn hình: `Slices` chạy vài mili giây mỗi khung rồi nhường.
 *  - Shader: gửi card đồ hoạ biên dịch SONG SONG trước khi vật vào cảnh. Để three tự biên dịch lúc vẽ lần đầu
 *    thì nó phải chờ từng cái một, cộng lại hơn hai giây.
 *  - Vật nào sẵn sàng thì mọc lên bàn, mỗi khung tối đa một vật, đúng thứ tự đã nặn.
 */
import * as THREE from "three";
import { clamp, disposeTree } from "../kit";
import type { Slices } from "./nature-air";

/** Mỗi khung chỉ dành chừng này mili giây cho việc nặn, và chừng này cho việc gửi shader. */
const SCULPT_MS = 7;
const COMPILE_MS = 6;
/** Card đồ hoạ mãi không báo xong thì cứ hiện vật lên. */
const PATIENCE_S = 4;
/** Cú chạm của bé phải được thấy trước đã: món đồ nhún xong vài khung đầu rồi mới bắt tay vào nặn. */
const HOP_FRAMES = 3;
/** Chạy ngoài vòng vẽ (kiểm thử): sau chừng này khung không thấy máy vẽ thì thôi chờ shader. */
const BLIND_FRAMES = 20;
const RISE_S = 0.5;

const backOut = (u: number) => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;

interface Piece {
  object: THREE.Object3D;
  /** null: chỉ biên dịch trước, ai cần thì tự đưa vào cảnh. */
  parent: THREE.Object3D | null;
  rise: boolean;
  materials: Set<THREE.Material> | null;
  waited: number;
}

/** Nơi vật được bỏ vào trong lúc nặn; `rise`: mọc lên khi sẵn sàng hay hiện thẳng. */
export interface Bench {
  group: THREE.Object3D;
  rise: boolean;
}

export class Workshop {
  private pieces: Piece[] = [];
  private known = new Set<THREE.Object3D>();
  private rising: { object: THREE.Object3D; size: THREE.Vector3; age: number }[] = [];
  private gpu: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera } | null = null;
  private asked = false;
  private frames = 0;
  private job: { work: Slices<void>; done(): void } | null = null;

  /** root: nhóm gốc của bộ cảnh, lõi đã gắn vào phòng. */
  constructor(
    private readonly root: THREE.Object3D,
    private readonly benches: readonly Bench[],
  ) {}

  start(work: Slices<void>, done: () => void): void {
    this.job = { work, done };
  }

  /** Máy quay của lõi; null khi chưa vẽ khung nào. */
  get camera(): THREE.Camera | null {
    return this.gpu?.camera ?? null;
  }

  /** Vật chưa cần hiện: chỉ gửi shader đi biên dịch trước. */
  ahead(object: THREE.Object3D | null): void {
    if (object) this.pieces.push({ object, parent: null, rise: false, materials: null, waited: 0 });
  }

  /** still: người dùng tắt chuyển động → vật hiện thẳng, không mọc. */
  tick(dt: number, still: boolean): void {
    this.meetRenderer();
    if (this.frames <= HOP_FRAMES) return;
    if (this.job) this.sculpt();
    this.compile();
    this.reveal(dt, still);
    for (let i = this.rising.length - 1; i >= 0; i--) {
      const r = this.rising[i]!;
      r.age += dt;
      const u = still ? 1 : clamp(r.age / RISE_S);
      r.object.scale.copy(r.size).multiplyScalar(Math.max(0.001, backOut(u)));
      if (u >= 1) {
        r.object.scale.copy(r.size);
        this.rising.splice(i, 1);
      }
    }
  }

  dispose(): void {
    this.job?.work.return();
    this.job = null;
    this.finish = null;
    // vật chưa kịp vào cảnh thì không ai khác dọn; vật biên dịch trước (parent null) có chủ riêng lo
    for (const p of this.pieces) if (p.parent) disposeTree(p.object);
    this.pieces = [];
    this.rising = [];
  }

  /** Bộ cảnh không được đưa máy vẽ, nên xin qua móc của Scene đúng một khung rồi trả lại nguyên trạng. */
  private meetRenderer(): void {
    this.frames++;
    if (this.asked) return;
    const scene = this.root.parent;
    if (!(scene instanceof THREE.Scene)) return;
    this.asked = true;
    const before = scene.onBeforeRender;
    scene.onBeforeRender = (renderer, s, camera, ...rest) => {
      scene.onBeforeRender = before;
      this.gpu = { renderer, scene, camera };
      (before as (...a: unknown[]) => void).call(scene, renderer, s, camera, ...rest);
    };
  }

  private sculpt(): void {
    const until = performance.now() + SCULPT_MS;
    do {
      const { done } = this.job!.work.next();
      this.collect();
      if (!done) continue;
      const after = this.job!.done;
      this.job = null;
      this.pieces.push({ object: new THREE.Group(), parent: null, rise: false, materials: new Set(), waited: 0 });
      this.finish = after;
      return;
    } while (performance.now() < until);
  }
  private finish: (() => void) | null = null;

  /** Vật vừa nặn xong: gỡ tạm ra, chờ shader rồi mới cho lên bàn. */
  private collect(): void {
    for (const { group, rise } of this.benches)
      for (const object of [...group.children]) {
        if (this.known.has(object)) continue;
        this.known.add(object);
        group.remove(object);
        this.pieces.push({ object, parent: group, rise, materials: null, waited: 0 });
      }
  }

  private compile(): void {
    if (!this.gpu) return;
    const { renderer, scene, camera } = this.gpu;
    const until = performance.now() + COMPILE_MS;
    for (const p of this.pieces) {
      if (p.materials) continue;
      p.materials = renderer.compile(p.object, camera, scene) as Set<THREE.Material>;
      if (performance.now() > until) return;
    }
  }

  private ready(p: Piece): boolean {
    if (!this.gpu) return this.frames > BLIND_FRAMES;
    if (!p.materials) return false;
    if (p.waited > PATIENCE_S) return true;
    for (const m of p.materials) {
      const program = (this.gpu.renderer.properties.get(m) as { currentProgram?: { isReady?(): boolean } }).currentProgram;
      if (program?.isReady && !program.isReady()) return false;
      p.materials.delete(m);
    }
    return true;
  }

  private reveal(dt: number, still: boolean): void {
    let shown = false;
    while (this.pieces.length && !shown) {
      const p = this.pieces[0]!;
      p.waited += dt;
      if (!this.ready(p)) return;
      this.pieces.shift();
      if (!p.parent) continue;
      p.parent.add(p.object);
      if (p.rise && !still) {
        this.rising.push({ object: p.object, size: p.object.scale.clone(), age: 0 });
        p.object.scale.multiplyScalar(0.001);
      }
      shown = true;
    }
    if (this.pieces.length || this.job || !this.finish) return;
    const done = this.finish;
    this.finish = null;
    done();
  }
}
