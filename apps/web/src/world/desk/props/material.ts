/**
 * Một vật liệu duy nhất cho mọi đồ vật: màu nằm trong đỉnh, độ bóng / kim loại / tự sáng nằm trong thuộc tính `aFinish`.
 * Nhờ vậy con mèo có thân đất nặn mờ và mắt bóng vẫn chỉ là MỘT lệnh vẽ.
 */
import type * as THREE from "three";
import { craft } from "../kit";

/** [độ nhám, kim loại, tự sáng] */
export type Finish = readonly [number, number, number];

export const FINISH = {
  clay: [0.78, 0, 0],
  matte: [0.92, 0, 0],
  wood: [0.62, 0, 0],
  paint: [0.42, 0, 0],
  gloss: [0.2, 0, 0],
  eye: [0.08, 0, 0],
  glint: [0.3, 0, 0.75],
  glow: [0.55, 0, 0.22],
  water: [0.1, 0, 0.16],
  brass: [0.34, 0.55, 0.12],
} as const satisfies Record<string, Finish>;

export type FinishName = keyof typeof FINISH;

function propMaterial(grain: number, rim: number): THREE.MeshStandardMaterial {
  const m = craft({ rough: 0.7, grain, bump: 0, freq: 11, rim });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    base.call(m, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aFinish;\nvarying vec3 vFinish;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFinish = aFinish;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFinish;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vFinish.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFinish.y;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFinish.z;");
  };
  m.customProgramCacheKey = () => "desk-prop";
  return m;
}

let clayMat: THREE.MeshStandardMaterial | null = null;
let paperMat: THREE.MeshStandardMaterial | null = null;

/** Đất nặn, gỗ sơn, kim loại nhỏ. */
export const toyMaterial = (): THREE.MeshStandardMaterial => (clayMat ??= propMaterial(0.1, 0.26));
/** Bìa giấy: gần như không bắt sáng ở mép. */
export const paperMaterial = (): THREE.MeshStandardMaterial => (paperMat ??= propMaterial(0.07, 0.12));

export function disposeMaterials(): void {
  clayMat?.dispose();
  paperMat?.dispose();
  clayMat = paperMat = null;
}
