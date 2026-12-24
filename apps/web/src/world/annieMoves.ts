/**
 * Động tác Annie làm mẫu: hàm THUẦN (động tác, tiến độ t ∈ [0,1]) → tư thế. desk/annie.ts áp tư thế lên khớp.
 * Góc tính bằng radian. hip > 0 = đưa chân ra trước, knee > 0 = gập gối, splay > 0 = dang chân ra ngoài.
 * armL âm / armR dương = giơ tay ngang rồi lên cao (cùng quy ước với desk/annie). armFwd > 0 = đưa hai tay ra trước.
 */
import type { AnnieAction } from "@proannie/contracts";

/** Một lần làm mẫu; `id` mới = làm lại từ đầu dù cùng động tác. */
export interface AnnieMove {
  action: AnnieAction;
  slow: boolean;
  id: number;
}

export interface Pose {
  hipL: number;
  hipR: number;
  kneeL: number;
  kneeR: number;
  splayL: number;
  splayR: number;
  armL: number;
  armR: number;
  armFwd: number;
  lean: number;
  tilt: number;
  /** Xoay cả người sang phải màn hình (để thấy rõ cú đá từ bên cạnh). */
  turn: number;
  hop: number;
  /** Vị trí bóng so với chân đứng, y = 0 là chạm đất. */
  ball: { x: number; y: number; z: number } | null;
  /** Mũ cách đỉnh đầu bao xa; 0 = đã đội. */
  helmet: number | null;
  eyesShut: boolean;
}

export const STAND: Pose = {
  hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, splayL: 0, splayR: 0,
  armL: -0.3, armR: 0.3, armFwd: 0, lean: 0, tilt: 0, turn: 0, hop: 0,
  ball: null, helmet: null, eyesShut: false,
};

export const ACTION_MS: Record<AnnieAction, number> = {
  balance: 3600, kick: 3000, helmet: 2800, brake: 2800, cheer: 2400, wait: 1600, sleep: 1200,
};
/** Làm mẫu chậm khi bé cần xem lại. */
export const SLOW = 1.6;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0 → 1 mượt khi t đi từ a tới b. */
const ramp = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
/** Lên trong [a,b], giữ, xuống trong [c,d]. */
const hold = (t: number, a: number, b: number, c: number, d: number) => ramp(t, a, b) * (1 - ramp(t, c, d));

const HIT = 0.55;
const BALL_X = 0.95;

export function poseFor(action: AnnieAction, t: number): Pose {
  const p: Pose = { ...STAND };
  switch (action) {
    case "balance": {
      const k = hold(t, 0.05, 0.25, 0.8, 0.98);
      p.hipR = 1.05 * k;
      p.kneeR = 0.3 * k;
      p.splayR = 0.55 * k;
      p.armL = -0.3 - 1.25 * k;
      p.armR = 0.3 + 1.25 * k;
      p.tilt = (0.06 + 0.05 * Math.sin(t * Math.PI * 6)) * k;
      break;
    }
    case "kick": {
      const side = hold(t, 0, 0.15, 0.85, 1);
      const back = hold(t, 0.2, 0.4, 0.42, HIT);
      const fwd = hold(t, 0.42, 0.62, 0.7, 0.88);
      p.turn = 1.15 * side;
      p.hipR = -0.8 * back + 1.25 * fwd;
      p.kneeR = 0.9 * back;
      p.lean = 0.1 * back - 0.12 * fwd;
      p.armL = -0.3 - 0.8 * side;
      p.armR = 0.3 + 0.8 * side;
      const u = clamp((t - HIT) / (1 - HIT));
      p.ball = { x: BALL_X + 2.6 * (1 - (1 - u) * (1 - u)), y: 0, z: 0.1 };
      break;
    }
    case "helmet": {
      const up = hold(t, 0, 0.2, 0.75, 1);
      p.armL = -0.3 - 2.3 * up;
      p.armR = 0.3 + 2.3 * up;
      p.helmet = t >= 0.7 ? 0 : 1.3 * (1 - ramp(t, 0.2, 0.7));
      break;
    }
    case "brake": {
      const k = hold(t, 0, 0.2, 0.82, 1);
      p.turn = 0.75 * k;
      const squeeze = 0.5 - 0.5 * Math.cos(clamp((t - 0.25) / 0.5) * Math.PI * 4);
      p.armFwd = (1.35 - 0.22 * squeeze) * k;
      p.lean = 0.12 * squeeze * k;
      break;
    }
    case "cheer": {
      const k = hold(t, 0, 0.12, 0.88, 1);
      p.armL = -0.3 - 2.3 * k;
      p.armR = 0.3 + 2.3 * k;
      p.hop = 0.42 * Math.abs(Math.sin(t * Math.PI * 3));
      p.splayL = p.splayR = (0.35 * p.hop) / 0.42;
      break;
    }
    case "wait": {
      const k = hold(t, 0, 0.25, 0.75, 1);
      p.armL = -0.3 - 1.2 * k;
      p.armR = 0.3 + 1.2 * k;
      p.turn = 0.35 * Math.sin(t * Math.PI * 2);
      break;
    }
    case "sleep": {
      const k = ramp(t, 0, 0.8);
      p.tilt = 0.16 * k;
      p.lean = 0.1 * k;
      p.eyesShut = t > 0.4;
      break;
    }
  }
  return p;
}
