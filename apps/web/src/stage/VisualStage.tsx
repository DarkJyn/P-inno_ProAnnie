"use client";
/**
 * Sân khấu hình: OpenUI Lang (stream dần) → EduKit Renderer.
 * - Chưa có hình → `empty` (Annie mời bé hỏi).
 * - Bé ngắt lời / plan lỗi → giữ nguyên hình đang có (text chỉ đổi khi hình mới bắt đầu tới).
 * - Quiz bị khoá khi `isStreaming`. /talk không dùng nữa (bàn học 3D); còn /lab dùng để so hiệu ứng.
 * - Renderer được `key` theo `illustration.seq` → mỗi hình mới có trạng thái Quiz/đếm mới
 *   (seq chỉ đổi khi delta đầu của hình mới tới, nên hình cũ vẫn hiện tới lúc đó).
 * - Stream bị cắt (`error = "incomplete"`) → nút nhỏ "Vẽ lại" gọi `illustration.retry()`.
 */
import type { ReactNode } from "react";
import type { VisualPlan } from "@proannie/contracts";
import { Renderer } from "@openuidev/react-lang";
import { EduThemeProvider, FocusStepProvider, PlanProvider, edukitLibrary } from "@proannie/edukit";
import { Icon } from "./icons";

/** `error` khi luồng hình đóng mà chưa xong (hình có thể dở dang). */
export const ILLUSTRATION_INCOMPLETE = "incomplete";

export interface IllustrationState {
  text: string;
  isStreaming: boolean;
  error: string | null;
  /** Mã của hình đang hiện; đổi khi hình mới bắt đầu tới. 0 = chưa có hình. */
  seq: number;
  /** Kế hoạch đã sinh ra hình ĐANG HIỆN: hình chỉ ghi khóa lấy nhãn và câu hỏi từ đây. */
  plan?: VisualPlan | null;
  /** Yêu cầu vẽ lại (vd. sau khi stream bị cắt). */
  retry: () => void;
}

export interface VisualStageProps {
  illustration: IllustrationState;
  focusStep: number | null;
  onAction?: (ev: unknown) => void;
  empty?: ReactNode;
}

export function VisualStage({ illustration, focusStep, onAction, empty }: VisualStageProps) {
  // `plan` = kế hoạch của chính hình đang hiện (đi kèm trong illustration), không phải kế hoạch mới nhất
  const { text, isStreaming, seq, error, retry, plan } = illustration;
  const incomplete = !isStreaming && error === ILLUSTRATION_INCOMPLETE;
  const hasPicture = text.trim().length > 0;
  return (
    <EduThemeProvider>
      <div className="pa-stage-inner" aria-busy={isStreaming} aria-live="off" data-streaming={isStreaming || undefined}>
        {hasPicture ? (
          <PlanProvider plan={plan}>
            <FocusStepProvider step={focusStep}>
              <Renderer
                key={seq}
                response={text}
                library={edukitLibrary}
                isStreaming={isStreaming}
                onAction={(ev) => onAction?.(ev)}
              />
            </FocusStepProvider>
          </PlanProvider>
        ) : (
          (empty ?? null)
        )}
        {isStreaming ? (
          <div className="pa-drawing" role="status">
            <span className="pa-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="pa-sr">Annie đang vẽ</span>
          </div>
        ) : null}
        {incomplete ? (
          <button
            type="button"
            className="pa-btn pa-btn--icon pa-redraw"
            aria-label="Vẽ lại"
            title="Vẽ lại"
            onClick={() => retry()}
            style={{ position: "absolute", top: "var(--ek-space-3)", right: "var(--ek-space-3)", zIndex: 2 }}
          >
            <Icon name="refresh" />
          </button>
        ) : null}
      </div>
    </EduThemeProvider>
  );
}
