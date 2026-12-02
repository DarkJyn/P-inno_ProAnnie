import { createContext, useContext, useMemo, type ReactNode } from "react";

/**
 * Phần của kế hoạch (VisualPlan) mà hình cần biết khi chương trình chỉ ghi khóa: nhãn các bước và câu hỏi của câu đố.
 * App bọc Renderer bằng PlanProvider; không có provider thì component dùng nhãn mặc định của từ vựng.
 */
export interface PlanInfo {
  steps: readonly string[];
  question: string;
}

const EMPTY: PlanInfo = { steps: [], question: "" };
const PlanContext = createContext<PlanInfo>(EMPTY);

export function PlanProvider({
  plan,
  children,
}: {
  plan: { steps?: readonly string[] | null; quiz?: { question?: string | null } | null } | null | undefined;
  children?: ReactNode;
}) {
  // khóa theo nội dung để hình không vẽ lại khi app tạo object kế hoạch mới với cùng nội dung
  const key = JSON.stringify([plan?.steps ?? [], plan?.quiz?.question ?? ""]);
  const value = useMemo<PlanInfo>(() => {
    const [steps, question] = JSON.parse(key) as [unknown, unknown];
    return {
      steps: Array.isArray(steps) ? steps.filter((s): s is string => typeof s === "string") : [],
      question: typeof question === "string" ? question : "",
    };
  }, [key]);
  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlanInfo(): PlanInfo {
  return useContext(PlanContext);
}
