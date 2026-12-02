import { useCallback, useEffect, useState } from "react";

/** Thời lượng mỗi bước khi sa bàn tự diễn (và khi bé chạm để xem lại một bước). */
export const STEP_MS = 4000;
/** Dừng thêm ở bước cuối trước khi quay về đầu, với cảnh không phải vòng tuần hoàn. */
export const END_HOLD_MS = 2000;

/**
 * Bước sa bàn đang diễn (tính từ 1; 0 khi chưa có bước nào).
 * - Annie đang focus bước nào thì diễn bước đó.
 * - Không có focus: tự diễn lần lượt rồi lặp lại. `enabled = false` (bản 2D, giảm chuyển động) thì đứng ở bước cuối.
 * - `replay(i)`: bé chạm thẻ bước i → diễn bước đó một lần; sau đó về bước Annie đang nói, hoặc tự diễn tiếp.
 *   Một focus mới luôn thắng thao tác chạm.
 */
export function useDioramaStep({
  count,
  focus,
  loop,
  enabled,
}: {
  count: number;
  focus: number | null;
  loop: boolean;
  enabled: boolean;
}): { step: number; replay(step: number): void } {
  const [tour, setTour] = useState(1);
  const [replayed, setReplayed] = useState<{ step: number } | null>(null);
  const touring = focus == null && enabled && replayed == null && count > 0;

  useEffect(() => {
    if (!touring) return;
    const last = tour >= count;
    const t = setTimeout(() => setTour(last ? 1 : tour + 1), last && !loop ? STEP_MS + END_HOLD_MS : STEP_MS);
    return () => clearTimeout(t);
  }, [touring, tour, count, loop]);

  useEffect(() => setReplayed(null), [focus]);

  useEffect(() => {
    if (!replayed) return;
    const t = setTimeout(() => {
      setTour(replayed.step >= count ? 1 : replayed.step + 1);
      setReplayed(null);
    }, STEP_MS);
    return () => clearTimeout(t);
    // `count` chỉ dùng để chọn bước kế; không khởi động lại đồng hồ khi stream thêm bước.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayed]);

  const replay = useCallback((step: number) => {
    if (Number.isFinite(step) && step >= 1) setReplayed({ step: Math.floor(step) });
  }, []);

  let step: number;
  if (count <= 0) step = 0;
  else if (replayed) step = Math.min(replayed.step, count);
  else if (focus != null) step = Math.min(Math.max(1, focus), count);
  else if (!enabled) step = count;
  else step = Math.min(tour, count);
  return { step, replay };
}
