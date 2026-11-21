import { createContext, useContext, type ReactNode } from "react";

/**
 * Bước đang được Annie giải thích (focus_step từ Gemini Live), bắt đầu từ 1.
 * `null` = không làm nổi bật bước nào (mọi bước hiển thị bình thường).
 */
const FocusStepContext = createContext<number | null>(null);

export function FocusStepProvider({
  step,
  children,
}: {
  step: number | null | undefined;
  children?: ReactNode;
}) {
  const value = typeof step === "number" && Number.isFinite(step) && step >= 1 ? Math.floor(step) : null;
  return <FocusStepContext.Provider value={value}>{children}</FocusStepContext.Provider>;
}

/** Bước đang focus (1-based) hoặc `null`. */
export function useFocusStep(): number | null {
  return useContext(FocusStepContext);
}

/**
 * Trạng thái hiển thị của bước `index` (0-based) khi có `count` bước.
 * - "active": đang được nói tới
 * - "dim": có bước khác đang focus
 * - "normal": không có focus (hoặc focus nằm ngoài phạm vi)
 */
export function stepState(focus: number | null, index: number, count: number): "active" | "dim" | "normal" {
  if (focus == null || focus > count) return "normal";
  return focus - 1 === index ? "active" : "dim";
}
