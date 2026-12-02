/** Kiểu dùng chung giữa các địa hình (places.ts, coast.ts), các hiệu ứng (fx.ts) và engine (index.ts). */
import type * as THREE from "three";
import type { QualityTier } from "../quality";
import type { TargetSpot } from "./markers";

/** Các "neo": chỗ mà hiệu ứng tự tìm tới. Địa hình nào hỗ trợ hiệu ứng nào thì phải có neo hiệu ứng đó cần. */
export interface PlaceAnchors {
  sun: THREE.Vector3;
  cloud: THREE.Vector3;
  /** Mặt đất (hoặc mặt nước) dưới đám mây: mưa, tuyết rơi xuống đây. */
  ground: THREE.Vector3;
  /** Chỗ trống phía trước để đặt tấm đứng. */
  center: THREE.Vector3;
  /** Giữa mặt nước (hơi nước bốc lên từ đây; tấm đứng nổi / bơi / chìm ở đây). */
  water?: THREE.Vector3;
  /** Bề rộng (x, z) của vùng mặt nước quanh `water`. */
  waterSpread?: [number, number];
  /** Đáy nước (tấm đứng chìm xuống đây). */
  floor?: THREE.Vector3;
  /** Chân cầu vồng (tâm vòng cung, sát mặt đất). */
  rainbow?: THREE.Vector3;
  moon?: THREE.Vector3;
  /** Gốc cây trồng, ngay mặt đất tại mặt cắt của luống (vườn). */
  plant?: THREE.Vector3;
}

/** Mức của từng hiệu ứng cho địa hình tự phản ứng (cây lay theo gió, sông chảy theo mưa): 0, 0.5 (còn lại), 1 (đang diễn). */
export type Levels = Record<string, number | undefined>;

export interface Place {
  root: THREE.Group;
  anchors: PlaceAnchors;
  /** Vùng chạm của từng vật trong DIORAMA_TARGETS thuộc địa hình này. `pos` có thể đổi theo thời gian (Trái Đất quay quanh Mặt Trời). */
  targets: Record<string, TargetSpot>;
  /** Điểm camera nhìn vào (mặc định do engine chọn). */
  look?: THREE.Vector3;
  /** Khoảng cách camera so với mặc định (> 1 lùi ra xa, < 1 lại gần). */
  zoom?: number;
  /** Không gian: nền trời đêm, ánh sáng chỉ từ Mặt Trời của chính địa hình. */
  space?: boolean;
  update(t: number, dt: number, levels: Levels): void;
}

/** Ánh sáng chung do nhóm hiệu ứng "trời" quyết định; engine đọc mỗi khung hình. */
export interface Env {
  /** 1 = giữa trưa, 0 = đêm. */
  daylight: number;
  /** 1 = ánh hoàng hôn cam. */
  warmth: number;
  sky: "day" | "sunset" | "night";
}

export interface FxCtx {
  a: PlaceAnchors;
  env: Env;
  place: Place;
}

export interface FxInstance {
  object: THREE.Object3D;
  /** 0 tắt, 1 kết quả còn lại của bước trước (tĩnh nhẹ), 2 đang diễn. */
  setLevel(level: 0 | 1 | 2, instant: boolean): void;
  update(t: number, dt: number): void;
  setQuality(tier: QualityTier): void;
  /** Chỗ camera lướt tới khi hiệu ứng đang diễn. */
  focus: THREE.Vector3;
}
