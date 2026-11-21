"use client";
/**
 * Sân khấu hình: OpenUI Lang (stream dần) → EduKit Renderer.
 * - Chưa có hình → `empty` (Annie mời bé hỏi).
 * - Bé ngắt lời / plan lỗi → giữ nguyên hình đang có (text chỉ đổi khi hình mới bắt đầu tới).
 * - Quiz bị khoá khi `isStreaming`; useIllustration trả false khi SSE `done`.
 */
import type { ReactNode } from "react";
import { Renderer } from "@openuidev/react-lang";
import { EduThemeProvider, FocusStepProvider, edukitLibrary } from "@proannie/edukit";
import type { IllustrationState } from "./useIllustration";

export interface VisualStageProps {
  illustration: IllustrationState;
  focusStep: number | null;
  onAction?: (ev: unknown) => void;
  empty?: ReactNode;
}

export function VisualStage({ illustration, focusStep, onAction, empty }: VisualStageProps) {
  const { text, isStreaming } = illustration;
  const hasPicture = text.trim().length > 0;
  return (
    <EduThemeProvider>
      <div className="pa-stage-inner" aria-busy={isStreaming} aria-live="off" data-streaming={isStreaming || undefined}>
        {hasPicture ? (
          <FocusStepProvider step={focusStep}>
            <Renderer
              response={text}
              library={edukitLibrary}
              isStreaming={isStreaming}
              onAction={(ev) => onAction?.(ev)}
            />
          </FocusStepProvider>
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
      </div>
    </EduThemeProvider>
  );
}
