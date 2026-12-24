/**
 * Thang chất lượng của bàn học: máy chậm thì giảm bóng đổ trước, giảm độ nét sau cùng.
 * Không bao giờ tắt khử răng cưa, không xuống dưới 1,25 điểm ảnh (hoặc dưới độ nét gốc của máy).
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

export function qualityFor(tier: QualityTier, devicePixelRatio: number): DeskQuality {
  const native = Math.min(2, Math.max(0.5, devicePixelRatio || 1));
  const atMost = (r: number) => Math.min(native, Math.max(MIN_DPR, r));
  switch (tier) {
    case 0:
      return { tier, pixelRatio: native, shadowSize: 2048, shadowEvery: 1 };
    case 1:
      return { tier, pixelRatio: native, shadowSize: 1024, shadowEvery: 2 };
    case 2:
      return { tier, pixelRatio: atMost(1.5), shadowSize: 1024, shadowEvery: 4 };
    case 3:
      return { tier, pixelRatio: atMost(MIN_DPR), shadowSize: 1024, shadowEvery: 6 };
  }
}

/** Đo tốc độ khung hình, gọi `onChange` khi phải xuống bậc. */
export function createQuality(onChange: (q: DeskQuality) => void) {
  const watch = createFpsWatch();
  let tier: QualityTier = 0;
  return {
    current: () => qualityFor(tier, globalThis.devicePixelRatio ?? 1),
    sample(dtMs: number) {
      const next = watch.sample(dtMs);
      if (next === tier) return;
      tier = next;
      onChange(qualityFor(tier, globalThis.devicePixelRatio ?? 1));
    },
  };
}
