/** Hình học phẳng bằng gỗ sơn: dùng chung cho sân khấu hình khối và hàng đáp án, nên một hình luôn một dáng, một màu. */
import * as THREE from "three";
import { Parts, lathe, mix } from "../kit";
import { roundedPoly, slab } from "../props/shapes";
import type { DeskProp } from "../set";
import type { StageMaterials } from "./common";

type P2 = readonly [number, number];
export const OUTLINES: Record<string, P2[]> = {
  square: [[-1, 0], [1, 0], [1, 2], [-1, 2]],
  triangle: [[-1.2, 0], [1.2, 0], [0, 2.08]],
  rectangle: [[-1.45, 0], [1.45, 0], [1.45, 1.75], [-1.45, 1.75]],
};
export const SHAPE_COLOR: Record<string, number> = { circle: 0xe06a50, square: 0x3d6fc0, triangle: 0xe5a035, rectangle: 0x6f9b45 };
/** Viền kem chạy theo cạnh. */
export const EDGE_COLOR = 0xfff1d6;

/** Tấm hình đa giác dày 0,52, đáy ở y = 0. */
export const polygonSlab = (outline: P2[]): THREE.BufferGeometry => slab(roundedPoly(outline, 0.1), 0.52, 0.09, 10, 0.7);

/** Mỗi cạnh một thanh bo tròn nằm trên mặt hình (hình học quanh gốc, kèm chỗ đặt). */
export function edgeBars(outline: P2[]): { geo: THREE.BufferGeometry; at: [number, number, number] }[] {
  const cx = outline.reduce((s, q) => s + q[0], 0) / outline.length;
  const cy = outline.reduce((s, q) => s + q[1], 0) / outline.length;
  const inset = outline.map(([x, y]) => [mix(cx, x, 0.8), mix(cy, y, 0.8)] as const);
  return inset.map((a, k) => {
    const b = inset[(k + 1) % inset.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.3;
    const geo = new THREE.CapsuleGeometry(0.075, len, 6, 14).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2);
    return { geo, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.265] };
  });
}

/** Đĩa tròn bán kính 1, tâm ở gốc, có vòng viền kem. */
export function addDisc(p: Parts, y = 0): void {
  const disc = lathe([[0.0001, -0.26], [0.91, -0.26], [0.97, -0.235], [1, -0.17], [1, 0.17], [0.97, 0.235], [0.91, 0.26], [0.0001, 0.26]], 100, false).rotateX(Math.PI / 2);
  p.add(disc, SHAPE_COLOR.circle!, { p: [0, y, 0] }).add(new THREE.TorusGeometry(0.78, 0.075, 14, 90), EDGE_COLOR, { p: [0, y, 0.265], s: [1, 1, 0.9] });
}

/** Hình đứng làm đáp án, cạnh dài nhất = `size`; null nếu khóa không phải hình phẳng cơ bản. */
export function shapeSolid(key: string, size: number, M: StageMaterials): DeskProp | null {
  const outline = OUTLINES[key];
  if (!outline && key !== "circle") return null;
  const p = new Parts();
  let w = 2;
  let h = 2;
  if (outline) {
    p.add(polygonSlab(outline), SHAPE_COLOR[key]!);
    for (const bar of edgeBars(outline)) p.add(bar.geo, EDGE_COLOR, { p: bar.at });
    w = Math.max(...outline.map((q) => q[0])) * 2;
    h = Math.max(...outline.map((q) => q[1]));
  } else addDisc(p, 1);
  const group = new THREE.Group();
  p.mesh(M.paint, group);
  const s = size / Math.max(w, h);
  group.scale.setScalar(s);
  return { group, size: new THREE.Vector3(w * s, h * s, 0.52 * s) };
}
