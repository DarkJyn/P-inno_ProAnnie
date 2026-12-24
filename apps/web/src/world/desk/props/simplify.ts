/**
 * Giảm tam giác có chọn lọc: gộp cạnh ở chỗ phẳng và đều màu, giữ dày ở tai, ngón, ranh giới màu.
 * Sau mỗi lần gộp, đỉnh mới được kéo lại đúng mặt đất nặn nên không bị xẹp.
 */

export interface MeshData {
  pos: number[];
  nor: number[];
  col: number[];
  tri: number[];
}

/** Tính lại vị trí / pháp tuyến / màu cho đỉnh mới; ghi thẳng vào out (9 số). */
export type Resample = (x: number, y: number, z: number, out: Float64Array) => void;

class Heap {
  private cost: number[] = [];
  private item: number[] = [];

  get size(): number {
    return this.cost.length;
  }

  push(cost: number, item: number): void {
    let i = this.cost.length;
    this.cost.push(cost);
    this.item.push(item);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cost[p]! <= cost) break;
      this.cost[i] = this.cost[p]!;
      this.item[i] = this.item[p]!;
      i = p;
    }
    this.cost[i] = cost;
    this.item[i] = item;
  }

  pop(): number {
    const top = this.item[0]!;
    const cost = this.cost.pop()!;
    const item = this.item.pop()!;
    const n = this.cost.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && this.cost[c + 1]! < this.cost[c]!) c++;
        if (this.cost[c]! >= cost) break;
        this.cost[i] = this.cost[c]!;
        this.item[i] = this.item[c]!;
        i = c;
      }
      this.cost[i] = cost;
      this.item[i] = item;
    }
    return top;
  }
}

export function simplify(m: MeshData, target: number, resample: Resample): MeshData {
  const { pos, nor, col, tri } = m;
  const nv = pos.length / 3;
  let live = tri.length / 3;
  if (live <= target) return m;
  const dead = new Uint8Array(tri.length / 3);
  const gone = new Uint8Array(nv);
  const stamp = new Uint32Array(nv);
  const around: number[][] = Array.from({ length: nv }, () => []);
  for (let t = 0; t < tri.length; t++) around[tri[t]!]!.push((t / 3) | 0);

  const cost = (a: number, b: number): number => {
    const A = a * 3;
    const B = b * 3;
    let len = 0;
    let bend = 0;
    let hue = 0;
    for (let i = 0; i < 3; i++) {
      len += (pos[A + i]! - pos[B + i]!) ** 2;
      bend += (nor[A + i]! - nor[B + i]!) ** 2;
      hue += (col[A + i]! - col[B + i]!) ** 2;
    }
    len = Math.sqrt(len);
    return len * (Math.sqrt(bend) + 1.1 * Math.sqrt(hue)) + 0.12 * len * len;
  };

  const heap = new Heap();
  const edges: number[] = []; // a, b, dấu a, dấu b
  const queue = (a: number, b: number) => {
    heap.push(cost(a, b), edges.length);
    edges.push(a, b, stamp[a]!, stamp[b]!);
  };
  for (let t = 0; t < tri.length; t += 3)
    for (let i = 0; i < 3; i++) {
      const a = tri[t + i]!;
      const b = tri[t + ((i + 1) % 3)]!;
      if (a < b) queue(a, b);
    }

  const ringA = new Set<number>();
  const ringB = new Set<number>();
  const ringOf = (v: number, out: Set<number>) => {
    out.clear();
    for (const t of around[v]!) for (let i = 0; i < 3; i++) if (tri[t * 3 + i] !== v) out.add(tri[t * 3 + i]!);
  };
  const next = new Float64Array(9);

  /** Tam giác quanh v có bị lật hoặc dẹt lại khi v dời về điểm mới không? */
  const breaks = (v: number, other: number): boolean => {
    for (const t of around[v]!) {
      const i = tri[t * 3]! === v ? 0 : tri[t * 3 + 1]! === v ? 1 : 2;
      const p = tri[t * 3 + ((i + 1) % 3)]!;
      const q = tri[t * 3 + ((i + 2) % 3)]!;
      if (p === other || q === other) continue;
      const P = p * 3;
      const Q = q * 3;
      const ux = pos[P]! - next[0]!;
      const uy = pos[P + 1]! - next[1]!;
      const uz = pos[P + 2]! - next[2]!;
      const wx = pos[Q]! - next[0]!;
      const wy = pos[Q + 1]! - next[1]!;
      const wz = pos[Q + 2]! - next[2]!;
      const nx = uy * wz - uz * wy;
      const ny = uz * wx - ux * wz;
      const nz = ux * wy - uy * wx;
      const area = Math.sqrt(nx * nx + ny * ny + nz * nz);
      const ex = pos[Q]! - pos[P]!;
      const ey = pos[Q + 1]! - pos[P + 1]!;
      const ez = pos[Q + 2]! - pos[P + 2]!;
      const longest = Math.max(ux * ux + uy * uy + uz * uz, wx * wx + wy * wy + wz * wz, ex * ex + ey * ey + ez * ez);
      if (area < 0.22 * longest) return true;
      for (const [x, y, z] of [
        [next[3]!, next[4]!, next[5]!],
        [nor[P]!, nor[P + 1]!, nor[P + 2]!],
        [nor[Q]!, nor[Q + 1]!, nor[Q + 2]!],
      ] as const)
        if (nx * x + ny * y + nz * z < 0.35 * area) return true;
    }
    return false;
  };

  while (live > target && heap.size) {
    const e = heap.pop();
    const a = edges[e]!;
    const b = edges[e + 1]!;
    if (gone[a] || gone[b] || stamp[a] !== edges[e + 2] || stamp[b] !== edges[e + 3]) continue;
    ringOf(a, ringA);
    ringOf(b, ringB);
    let shared = 0;
    for (const v of ringA) if (ringB.has(v)) shared++;
    if (shared !== 2) continue;
    const A = a * 3;
    const B = b * 3;
    resample((pos[A]! + pos[B]!) / 2, (pos[A + 1]! + pos[B + 1]!) / 2, (pos[A + 2]! + pos[B + 2]!) / 2, next);
    if (breaks(a, b) || breaks(b, a)) continue;
    for (let i = 0; i < 3; i++) {
      pos[A + i] = next[i]!;
      nor[A + i] = next[3 + i]!;
      col[A + i] = next[6 + i]!;
    }
    gone[b] = 1;
    stamp[a]!++;
    const keep: number[] = [];
    for (const t of around[a]!) {
      if (tri[t * 3] === b || tri[t * 3 + 1] === b || tri[t * 3 + 2] === b) {
        dead[t] = 1;
        live--;
        for (let i = 0; i < 3; i++) {
          const v = tri[t * 3 + i]!;
          if (v !== a && v !== b) around[v] = around[v]!.filter((x) => x !== t);
        }
      } else keep.push(t);
    }
    for (const t of around[b]!) {
      if (dead[t]) continue;
      for (let i = 0; i < 3; i++) if (tri[t * 3 + i] === b) tri[t * 3 + i] = a;
      keep.push(t);
    }
    around[a] = keep;
    ringOf(a, ringA);
    for (const v of ringA) queue(a, v);
  }

  const map = new Int32Array(nv).fill(-1);
  const out: MeshData = { pos: [], nor: [], col: [], tri: [] };
  for (let t = 0; t < dead.length; t++) {
    if (dead[t]) continue;
    for (let i = 0; i < 3; i++) {
      const v = tri[t * 3 + i]!;
      if (map[v]! < 0) {
        map[v] = out.pos.length / 3;
        for (let q = 0; q < 3; q++) {
          out.pos.push(pos[v * 3 + q]!);
          out.nor.push(nor[v * 3 + q]!);
          out.col.push(col[v * 3 + q]!);
        }
      }
      out.tri.push(map[v]!);
    }
  }
  return out;
}
