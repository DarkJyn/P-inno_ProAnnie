/**
 * Động tác của Annie trên bàn học. Phần "tư thế theo thời gian" dùng chung với annieMoves cũ (một nguồn sự thật,
 * bài học và test dựa vào ACTION_MS / SLOW); ở đây chỉ đổi góc khớp sang chỗ đặt bàn tay, vì tay mới uốn theo đường cong.
 */
import type { Pose } from "../annieMoves";

export { ACTION_MS, SLOW, STAND, poseFor, type Pose } from "../annieMoves";

export type Point = [x: number, y: number, z: number];

/** Vai và tầm với, đo từ đế giày. */
const SHOULDER_X = 0.4;
const SHOULDER_Y = 1.8;
const REACH = 0.93;

/**
 * Góc giơ tay (0 = buông, π/2 = ngang, π = thẳng lên) và góc đưa ra trước → vị trí cổ tay.
 * side = -1: tay bên trái màn hình.
 */
export function wristFor(side: -1 | 1, raise: number, forward: number): Point {
  const a = Math.min(2.55, Math.max(0.42, raise));
  const out = Math.sin(a), down = -Math.cos(a);
  // giơ cao thì đưa nhẹ ra trước để tay không xuyên tóc
  const lift = Math.max(0, down);
  return [
    side * (SHOULDER_X + REACH * out * (1 - 0.45 * Math.min(1, forward)) + 0.3 * lift),
    SHOULDER_Y + REACH * (down * Math.cos(forward) + 0.1 * lift),
    0.16 + REACH * (-Math.min(0, down) * Math.sin(forward)) + 0.3 * lift + 0.25 * Math.min(1, forward),
  ];
}

export function wristsOf(p: Pose): { L: Point; R: Point } {
  return { L: wristFor(-1, -p.armL, p.armFwd), R: wristFor(1, p.armR, p.armFwd) };
}
