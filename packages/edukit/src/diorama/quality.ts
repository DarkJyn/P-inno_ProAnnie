/**
 * Theo dõi tốc độ khung hình để sa bàn tự hạ chất lượng trên máy yếu.
 * Bậc 1: bỏ đổ bóng + nửa số hạt. Bậc 2: tỉ lệ điểm ảnh 1. Bậc 3: bỏ 3D, về bản 2D.
 * Không import three: test được ở Node.
 */
export type QualityTier = 0 | 1 | 2 | 3;

/** MỘT khung lẻ dài hơn mức này là do tab vừa quay lại / máy vừa thức, không tính vào tốc độ. Nhiều khung dài liên tiếp thì là máy quá chậm và được tính. */
const STALL_MS = 500;

export function createFpsWatch({ lowFps = 24, windowMs = 3000 }: { lowFps?: number; windowMs?: number } = {}): {
  sample(dtMs: number): QualityTier;
} {
  let tier: QualityTier = 0;
  let elapsed = 0;
  let frames = 0;
  let stalled = false;
  return {
    /** Gọi mỗi khung hình với khoảng cách tới khung trước (ms). Trả bậc chất lượng hiện tại. */
    sample(dtMs: number): QualityTier {
      if (!(dtMs > 0)) return tier;
      const long = dtMs > STALL_MS;
      const skip = long && !stalled;
      stalled = long;
      if (skip) return tier;
      elapsed += dtMs;
      frames += 1;
      if (elapsed >= windowMs) {
        if ((frames * 1000) / elapsed < lowFps && tier < 3) tier = (tier + 1) as QualityTier;
        elapsed = 0;
        frames = 0;
      }
      return tier;
    },
  };
}
