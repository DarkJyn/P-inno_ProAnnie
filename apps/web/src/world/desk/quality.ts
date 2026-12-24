/**
 * Thang chất lượng của bàn học: máy chậm thì bỏ phần vẽ dư trước, rồi giảm bóng đổ, giảm độ nét sau cùng.
 * Không bao giờ tắt khử răng cưa, không xuống dưới 1,25 điểm ảnh (hoặc dưới độ nét gốc của máy).
 *
 * Vẽ dư (supersampling): khử răng cưa của WebGL chỉ có 4 mẫu mỗi điểm ảnh, tức ba mức xám giữa mặt sáng và tóc sẫm.
 * Trên màn hình thưa điểm ảnh (DPR 1) mắt vẫn thấy bậc thang, nên máy nào kham nổi thì vẽ gấp đôi rồi để trình duyệt thu lại.
 */
import { createFpsWatch, type QualityTier } from "../../../../../packages/edukit/src/diorama/quality";

export interface DeskQuality {
  tier: QualityTier;
  pixelRatio: number;
  shadowSize: number;
  /** Vẽ lại bóng đổ mỗi N khung. */
  shadowEvery: number;
}

const MIN_DPR = 1.25;
const MAX_DPR = 2;
/** Số điểm ảnh tối đa khi vẽ dư: 1280 × 800 gấp đôi là 4,1 triệu. */
const EXTRA_PIXELS = 4.6e6;
/** Các nấc vẽ dư: gấp đôi, gấp rưỡi, thôi. */
const EXTRA = [2, 1.5, 0] as const;
export type ExtraStep = 0 | 1 | 2;

/** Độ nét khi vẽ dư; không bao giờ thấp hơn độ nét gốc. `area` = diện tích khung vẽ theo CSS px. */
export function sharpRatio(native: number, step: ExtraStep, area: number): number {
  const wanted = Math.min(EXTRA[step], Math.sqrt(EXTRA_PIXELS / Math.max(1, area)));
  // dư quá ít thì chỉ làm nhoè chứ không mịn hơn
  return wanted < native * 1.2 ? native : wanted;
}

export function qualityFor(tier: QualityTier, devicePixelRatio: number, step: ExtraStep = 2, area = 1): DeskQuality {
  const native = Math.min(MAX_DPR, Math.max(0.5, devicePixelRatio || 1));
  const atMost = (r: number) => Math.min(native, Math.max(MIN_DPR, r));
  switch (tier) {
    case 0:
      return { tier, pixelRatio: sharpRatio(native, step, area), shadowSize: 2048, shadowEvery: 1 };
    case 1:
      return { tier, pixelRatio: native, shadowSize: 1024, shadowEvery: 2 };
    case 2:
      return { tier, pixelRatio: atMost(1.5), shadowSize: 1024, shadowEvery: 4 };
    case 3:
      return { tier, pixelRatio: atMost(MIN_DPR), shadowSize: 1024, shadowEvery: 6 };
  }
}

/** Vẽ dư là phần xa xỉ: chỉ giữ khi máy vẫn chạy trên mức này. */
const EXTRA_FPS = 28;

/** Đo tốc độ khung hình, gọi `onChange` khi phải xuống nấc. */
export function createQuality(onChange: (q: DeskQuality) => void) {
  let watch = createFpsWatch();
  let tier: QualityTier = 0;
  let step: ExtraStep = 0;
  let area = 1;
  let extraWatch = createFpsWatch({ lowFps: EXTRA_FPS, windowMs: 2000 });
  const current = () => qualityFor(tier, globalThis.devicePixelRatio ?? 1, step, area);
  const usingExtra = () => tier === 0 && current().pixelRatio > qualityFor(1, globalThis.devicePixelRatio ?? 1).pixelRatio;
  return {
    current,
    /** Kích thước khung vẽ (CSS px). */
    resize(width: number, height: number) {
      area = width * height;
    },
    sample(dtMs: number) {
      if (usingExtra()) {
        // còn phần dư để bỏ thì bỏ trước, chưa đụng tới bóng đổ
        if (extraWatch.sample(dtMs) === 0) return;
        step = (step + 1) as ExtraStep;
        extraWatch = createFpsWatch({ lowFps: EXTRA_FPS, windowMs: 2000 });
        watch = createFpsWatch();
        onChange(current());
        return;
      }
      const next = watch.sample(dtMs);
      if (next === tier) return;
      tier = next;
      onChange(current());
    },
  };
}

/** Ngân sách mỗi khung kể cả bóng, cho máy tính bảng tầm trung (spec 2026-12-24). */
export const BUDGET = { calls: 150, triangles: 200_000 } as const;

/** Giữ khung nặng nhất kể từ lần `reset` gần nhất (mỗi lần đổi cảnh). */
export function createLoadMeter() {
  let calls = 0;
  let triangles = 0;
  return {
    reset() {
      calls = triangles = 0;
    },
    /** true khi vừa có khung nặng hơn trước. */
    add(c: number, t: number): boolean {
      if (c <= calls && t <= triangles) return false;
      calls = Math.max(calls, c);
      triangles = Math.max(triangles, t);
      return true;
    },
    over: () => calls > BUDGET.calls || triangles > BUDGET.triangles,
    /** "110 lệnh, 187000 tam giác", thêm "VƯỢT" khi quá ngân sách. */
    text(): string {
      return `${calls} lệnh, ${triangles} tam giác${this.over() ? " VƯỢT" : ""}`;
    },
  };
}
