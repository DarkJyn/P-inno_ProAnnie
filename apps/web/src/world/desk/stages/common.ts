/** Phần chung của các sân khấu câu trả lời: bố cục theo khổ máy, vật liệu, khối gỗ dựng sẵn và giao diện một màn diễn. */
import * as THREE from "three";
import type { LineupStage, StageBase, StageScript } from "@proannie/edukit/stage";
import { C, Parts, V, craft, lathe, rbox, type PartTransform } from "../kit";
import type { DeskLayout, DeskSetContext, DeskStaging, DeskTouchable } from "../set";
import type { Reel } from "./reel";

/** Màu từng nhóm / khối: đủ xa nhau, cùng độ trầm với gỗ và tường. */
export const TONES = [0xdf5b45, 0x3d6fc0, 0x6f9b45, 0xe0932c, 0x8a5fa8] as const;
/** Màu nỉ lót dưới đồ vật, cùng thứ tự với TONES. */
export const FELTS = [0xd9674f, 0x4f7fc4, 0x7f9f4c, 0xe2a23a, 0x9470b0] as const;
/** Màu kem sáng hơn 1: chữ, chấm trên mặt đứng (khuất nắng) vẫn ra trắng ngà chứ không xám. */
export const BRIGHT = (): THREE.Color => new THREE.Color(0xfff6e2).multiplyScalar(2.1);
export const tone = (i: number): number => TONES[i % TONES.length]!;
export const felt = (i: number): number => FELTS[i % FELTS.length]!;

export interface Area {
  /** Tâm ngang và nửa bề rộng chỗ bày đồ. */
  cx: number;
  half: number;
  /** Mép sau và chỗ đứng chính của đồ. */
  z: number;
  pitch: number;
  /** Góc nhìn khi hàng đáp án đã bày ra phía trước: dốc hơn để không che đồ phía sau. */
  quizPitch: number;
  annie: DeskStaging["annie"];
}

export const AREAS: Record<DeskLayout, Area> = {
  wide: { cx: 1.75, half: 4.9, z: -0.7, pitch: 0.36, quizPitch: 0.54, annie: { at: V(-4.55, 0, -2.5), yaw: 0.3, scale: 1.3 } },
  tall: { cx: 0, half: 4.2, z: 0.6, pitch: 0.42, quizPitch: 0.54, annie: { at: V(0, 0, -4.4), yaw: 0, scale: 1.4 } },
  slim: { cx: 0, half: 3.45, z: 0.6, pitch: 0.42, quizPitch: 0.54, annie: { at: V(0, 0, -4), yaw: 0, scale: 1.25 } },
};

/** Máy dọc, đồ cao (kệ, đồng hồ, một vật lớn): Annie đứng cạnh thay vì đứng sau, kẻo bị che mất mặt. */
export const BESIDE: Record<"tall" | "slim", Area> = {
  tall: { cx: 1.55, half: 2.75, z: 0.4, pitch: 0.34, quizPitch: 0.54, annie: { at: V(-2.75, 0, -1.4), yaw: 0.3, scale: 1.2 } },
  slim: { cx: 1.4, half: 2.2, z: 0.4, pitch: 0.34, quizPitch: 0.54, annie: { at: V(-2.2, 0, -1.4), yaw: 0.3, scale: 1 } },
};

export function stageMaterials() {
  return {
    wood: craft({ rough: 0.56, grain: 0.16, freq: 5, bump: 0.0015, rim: 0.28 }),
    paint: craft({ rough: 0.36, grain: 0.05, bump: 0.002, rim: 0.3 }),
    felt: craft({ rough: 1, grain: 0.13, freq: 13, bump: 0.006, rim: 0.34, rimColor: 0xffe6c8 }),
    ceramic: craft({ rough: 0.2, grain: 0.02, bump: 0, rim: 0.3, env: 1.2 }),
  };
}
export type StageMaterials = ReturnType<typeof stageMaterials>;

/** Mọi thứ một màn diễn cần. */
export interface Stagehand {
  script: StageScript;
  ctx: DeskSetContext;
  area: Area;
  M: StageMaterials;
  reel: Reel;
  /** Annie nhìn và chỉ vào điểm này (toạ độ thế giới); null = nhìn bé. */
  focus(p: THREE.Vector3 | null): void;
}

export type LineupHand = Stagehand & { script: StageBase & LineupStage };

/** Một màn diễn: chỉ lo đồ của mình. Nhịp, câu đố, khung hình do director.ts giữ. */
export interface Show {
  group: THREE.Group;
  /** Hộp chứa trọn đồ khi đã bày xong. */
  box: THREE.Box3;
  pitch?: number;
  /** Xếp động tác của nhịp i (từ 0) vào cuộn. Nhịp đã diễn rồi thì chỉ nhắc lại. */
  beat(i: number, count: number): void;
  /** Đếm / điểm lại từng món sau khi bé trả lời. */
  recount(): void;
  /**
   * Gọi lúc mở câu đố: cất những món sắp xuất hiện lại ở hàng đáp án, để mỗi vật chỉ có MỘT bản trên bàn.
   * Trả về hộp của phần còn lại; null = giữ nguyên.
   */
  makeRoom?(answers: readonly string[]): THREE.Box3 | null;
  /** Cỡ tương đối 0..1 của một vật khi làm đáp án: kiến không thể to bằng voi. */
  relative?(prop: string): number;
  touchables?(): DeskTouchable[];
  tick?(t: number, dt: number): void;
  /** Việc dọn riêng (font đang nạp...); hình học và vật liệu đạo diễn đã lo. */
  dispose?(): void;
}

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Đế gỗ tròn có vành sơn màu: chỗ đứng của một vật. Mặt trên ở y = h. */
export function plinth(p: Parts, r: number, h: number, color: number, at: PartTransform["p"] = [0, 0, 0]): void {
  const b = Math.min(0.07, h * 0.3);
  p.add(lathe([[0.0001, 0], [r - b, 0], [r - b * 0.3, b * 0.3], [r, b], [r, h - b], [r - b * 0.3, h - b * 0.3], [r - b, h], [r * 0.86, h]], 52, false), C.oakLight, { p: at }, 0.12);
  p.add(lathe([[r * 0.87, h - 0.012], [r * 0.86, h + 0.012], [r * 0.82, h + 0.022], [0.0001, h + 0.022]], 52, false), color, { p: at });
}

export const boxOf = (cx: number, half: number, y: number, z0: number, z1: number): THREE.Box3 => new THREE.Box3(V(cx - half, 0, z0), V(cx + half, y, z1));
