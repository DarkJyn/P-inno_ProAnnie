/** Diễn xuất: trạng thái + thời gian → nét mặt và tư thế mong muốn. Hàm thuần, không đụng tới three. */
import type { AnnieState } from "@proannie/edukit";
import type { Point } from "../annieMoves";
import { NEUTRAL, type Expression } from "./face";

export interface Acting {
  face: Expression;
  wristL: Point;
  wristR: Point;
  headPitch: number;
  headYaw: number;
  headTilt: number;
  lean: number;
  /** Nghiêng người sang bên. */
  sway: number;
  hop: number;
}

export interface Cue {
  /** Giây, tính từ lúc vào trạng thái. */
  since: number;
  holding: boolean;
  /** Đang vẫy tay chào. */
  greet: boolean;
}

const wave = (t: number, f: number, ph = 0) => Math.sin(t * f + ph);
const pulse = (x: number) => Math.exp(-x * x);

/** Độ mở miệng khi nói: có âm tiết, có quãng nghỉ, không đều như máy. */
function syllable(t: number): { open: number; round: number; wide: number } {
  const beat = Math.abs(Math.sin(t * 8.3 + 0.9 * Math.sin(t * 2.1)));
  const phrase = 0.45 + 0.55 * Math.max(0, Math.sin(t * 1.55 + 0.7 * Math.sin(t * 0.6)) * 0.8 + 0.4);
  const vowel = 0.5 + 0.5 * Math.sin(t * 5.1 + 2 * Math.sin(t * 1.3));
  return { open: Math.pow(beat, 1.3) * Math.min(1, phrase), round: vowel * vowel, wide: 1 - vowel };
}

export function act(state: AnnieState, t: number, cue: Cue): Acting {
  const face: Expression = { ...NEUTRAL };
  const a: Acting = {
    face,
    wristL: [-0.98, 1.13 + 0.012 * wave(t, 1.9), 0.27],
    wristR: [0.98, 1.13 + 0.012 * wave(t, 1.9, 0.6), 0.27],
    headPitch: 0.012 * wave(t, 0.83),
    headYaw: 0.05 * wave(t, 0.47),
    headTilt: 0.035 * wave(t, 0.61),
    lean: 0,
    sway: 0.018 * wave(t, 0.72),
    hop: 0,
  };
  // thỉnh thoảng liếc sang bên rồi quay lại
  const glance = pulse(((t % 9.5) - 6.4) / 0.55) - pulse(((t % 13) - 9.1) / 0.5);

  switch (state) {
    case "idle":
      face.lookX = 0.55 * glance;
      a.headYaw += 0.12 * glance;
      face.browL = face.browR = 0.012;
      if (cue.greet) {
        a.wristR = [1.18 + 0.1 * wave(t, 9), 2.32 + 0.03 * wave(t, 9, 1.2), 0.42];
        a.headTilt = -0.1;
        Object.assign(face, { mouthOpen: 0.17, mouthW: 0.15, smile: 0.07, teeth: 1, cheek: 0.32, browL: 0.04, browR: 0.04, blush: 0.9 });
      }
      break;
    case "listening":
      a.headTilt = -0.19 + 0.02 * wave(t, 1.2);
      a.headPitch = 0.03 + 0.035 * Math.max(0, wave(t, 1.35)) ** 6;
      a.headYaw = 0.03;
      a.lean = 0.06;
      a.wristR = cue.holding ? [1.12, 2.27, 0.4] : [1.02, 2.36, 0.34];
      a.wristL = [-0.72, 1.24, 0.5];
      Object.assign(face, { open: 1.16, pupil: 1.1, cheek: 0, browL: 0.05, browR: 0.062, browTilt: 0.2, mouthW: 0.1, mouthOpen: 0.08, round: 0.4, smile: 0.035, lookX: 0.12, lookY: 0.12 });
      break;
    case "thinking": {
      const drift = 0.5 + 0.5 * wave(t, 0.7);
      a.headYaw = 0.2 + 0.05 * drift;
      a.headPitch = -0.13;
      a.headTilt = 0.13 + 0.02 * wave(t, 0.9);
      a.wristR = [0.33, 2.06 + 0.012 * wave(t, 5.2), 0.9];
      a.wristL = [-0.28, 1.42, 0.72];
      a.sway = -0.03;
      Object.assign(face, { open: 0.93, cheek: 0.05, lookX: 0.75 - 0.35 * drift, lookY: 0.85, browL: 0.034, browR: 0.066, browTilt: 0.24, mouthX: 0.02, mouthW: 0.1, mouthOpen: 0, round: 0, smile: 0.055 });
      break;
    }
    case "speaking": {
      const m = syllable(t);
      a.headPitch = 0.03 * wave(t, 2.6) - 0.02;
      a.headYaw = 0.07 * wave(t, 1.1);
      a.headTilt = 0.07 * wave(t, 0.95, 0.8);
      a.wristR = [0.95 + 0.06 * wave(t, 1.9), 1.7 + 0.13 * wave(t, 2.3), 0.62];
      a.wristL = [-0.92 - 0.05 * wave(t, 1.6), 1.45 + 0.12 * wave(t, 1.8, 2), 0.6];
      const brow = 0.024 + 0.02 * wave(t, 2.3);
      Object.assign(face, {
        browL: brow, browR: brow + 0.008, cheek: 0.16,
        mouthOpen: 0.03 + 0.17 * m.open, mouthW: 0.115 + 0.035 * m.wide * m.open - 0.03 * m.round, round: 0.15 + 0.6 * m.round, smile: 0.05 * (1 - 0.6 * m.round), teeth: 0.9 * m.wide,
      });
      break;
    }
    case "happy": {
      const b = Math.abs(wave(t, 6));
      a.hop = 0.24 * b;
      a.headTilt = 0.09 * wave(t, 6);
      a.headPitch = -0.06;
      a.wristL = [-1.16 - 0.05 * wave(t, 12), 2.34 + 0.05 * b, 0.42];
      a.wristR = [1.16 + 0.05 * wave(t, 12), 2.34 + 0.05 * b, 0.42];
      Object.assign(face, { open: 0, joy: 1, cheek: 0.6, browL: 0.055, browR: 0.055, browTilt: 0.16, mouthOpen: 0.245, mouthW: 0.185, smile: 0.075, teeth: 1, blush: 1.15 });
      break;
    }
  }
  return a;
}

/** Chớp mắt: 1 = mở, 0 = khép; đôi khi chớp hai cái liền. Mí sập và mở thật nhanh, quãng nửa chừng chỉ thoáng qua một khung hình. */
export function blink(t: number): number {
  const u = t % 3.9;
  const one = (c: number) => Math.exp(-(((u - c) / 0.06) ** 10));
  const twice = Math.floor(t / 3.9) % 3 === 1 ? one(3.42) : 0;
  return 1 - Math.min(1, one(3.12) + twice);
}
