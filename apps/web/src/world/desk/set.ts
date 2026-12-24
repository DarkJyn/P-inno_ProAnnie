/**
 * Giao diện chung giữa lõi bàn học và từng bộ cảnh. Lõi giữ phòng, đèn, máy quay, Annie, vật điều khiển và vòng lặp;
 * bộ cảnh chỉ dựng đồ của mình vào `group` rồi trả về DeskSet.
 */
import type * as THREE from "three";
import type { AnnieAction } from "@proannie/contracts";
import type { AnnieState } from "@proannie/edukit";
import type { DeskShot, DeskTap } from "./types";

/** wide = ngang, tall = máy tính bảng dọc, slim = điện thoại dọc. */
export type DeskLayout = "wide" | "tall" | "slim";

export interface DeskAnnie {
  group: THREE.Group;
  setState(state: AnnieState): void;
  /** Đầu và mắt hướng tới điểm (toạ độ thế giới); null = nhìn bé. */
  lookAt(p: THREE.Vector3 | null): void;
  /** Tay phía gần chỉ tới điểm; null = buông tay. */
  pointAt(p: THREE.Vector3 | null): void;
  /** Vật cầm ở tay phải (cốc, lá sen); null = bỏ xuống. */
  hold(o: THREE.Object3D | null): void;
  play(action: AnnieAction | null, slow: boolean, onEnd: () => void): void;
  /** Nhảy sang chỗ khác trên bàn (toạ độ thế giới, góc quay quanh trục đứng). instant: khi mới dựng cảnh. */
  moveTo(p: THREE.Vector3, yaw: number, scale: number, instant?: boolean): void;
  setStill(still: boolean): void;
  update(t: number, dt: number): void;
  dispose(): void;
}

export interface DeskProp {
  group: THREE.Group;
  /** Kích thước thật sau khi co: vật đứng trên y = 0, tâm ở x = z = 0. */
  size: THREE.Vector3;
  update?(t: number, dt: number): void;
}

/** Chỗ lõi cần đặt Annie và khung hình máy quay phải thấy trọn. Mặt bàn là y = 0, bé ngồi phía +z. */
export interface DeskStaging {
  annie: { at: THREE.Vector3; yaw: number; scale: number };
  /** Hộp nội dung (không kể Annie và vật điều khiển); lõi tự tìm khoảng cách máy quay để thấy trọn hộp, Annie và chừa mép bàn có chữ. */
  frame: THREE.Box3;
  /** Góc nhìn xuống, radian; mặc định của lõi khoảng 0,3. */
  pitch?: number;
}

export interface DeskTouchable {
  id: string;
  /** Tên tiếng Việt cho trình đọc màn hình. */
  label: string;
  object: THREE.Object3D;
  /** null = chỉ phản hồi tại chỗ (nhún, kêu), không báo cho React. */
  tap: DeskTap | null;
  /** Phản hồi ngay khi chạm. */
  onTouch?(): void;
}

export interface DeskSetContext {
  layout: DeskLayout;
  annie: DeskAnnie;
  still: boolean;
  onDemoEnd(cue: number): void;
  /** Gọi khi danh sách vật chạm được hoặc staging đổi. */
  invalidate(): void;
}

export interface DeskSet {
  group: THREE.Group;
  staging: DeskStaging;
  touchables(): DeskTouchable[];
  /** Cùng loại cảnh, dữ liệu mới (đổi nhịp, mở câu đố, đổi bước). Trả false nếu phải dựng lại. */
  update(shot: DeskShot): boolean;
  /** Trả về chỗ của vật đúng (toạ độ thế giới) khi bé vừa trả lời đúng lần đầu, để lõi bắn pháo giấy ở đó. */
  answer?(index: number, correct: boolean): THREE.Vector3 | null;
  tick(t: number, dt: number): void;
  /** Phải giải phóng mọi geometry, material, texture tự tạo. */
  dispose(): void;
}

export type DeskSetFactory<S extends DeskShot = DeskShot> = (shot: S, ctx: DeskSetContext) => DeskSet;

/**
 * Nơi xuất của từng bộ cảnh (lõi nạp động bằng import()):
 *   ./home.ts          export const createSet: DeskSetFactory<Extract<DeskShot, { type: "home" }>>
 *   ./stages/index.ts  export const createSet: DeskSetFactory<Extract<DeskShot, { type: "stage" }>>  (tự chọn theo script.stage)
 *   ./board/index.ts   export const createSet: DeskSetFactory<Extract<DeskShot, { type: "board" | "show" }>>
 * Annie:  ./annie.ts        export function createDeskAnnie(): DeskAnnie
 * Đồ vật: ./props/index.ts  export function makeProp(key: string, opts?: { size?: number }): DeskProp
 */
