# Bàn học của Annie: kế hoạch thực hiện

> **For agentic workers:** mỗi task một agent; chỉ sửa file trong mục Files của mình. Không commit (điều phối viên commit). TDD cho phần logic.

**Goal:** Thay giao diện `/talk`, `/`, `/howto` bằng bàn học 3D của Annie; câu trả lời dựng thẳng từ `VisualPlan`, không gọi AI lần hai.
**Architecture:** `VisualPlan` → `compileStage` → `StageScript` → `DeskShot` → bàn học three.js. React giữ phiên giọng nói và bài học, thế giới giữ hình, máy quay và chạm.
**Tech Stack:** three 0.170, React 19, Next 16, zod 4, vitest 5.
**Spec:** `docs/superpowers/specs/2026-12-24-annie-desk-design.md` (đọc trước).

## Global Constraints
- Chữ cho người dùng là tiếng Việt có dấu; màn của bé chỉ có một câu của Annie.
- Không thư viện mới, không tài nguyên mạng, không file mô hình.
- Không gọi API trả phí. Không ghi nội dung kế hoạch hay lời bé ra log.
- Contract trong `packages/edukit/src/stage/types.ts` và `apps/web/src/world/desk/types.ts` là cố định; cần đổi thì báo, không tự đổi.
- three.js chỉ nạp động; file có three không được import tĩnh từ màn hình React.
- Hình học và texture: `dispose()` khi rời cảnh. Ngân sách 150 lệnh vẽ, 200k tam giác.
- Cổng 3000 là máy chủ dev của chủ dự án: không dừng, không mở bản thứ hai.

## Review Focus
1. Đổi cảnh liên tiếp thật nhanh (bé chạm loạn): không cảnh nào kẹt, không rò bộ nhớ, `onDemoEnd` vẫn tới.
2. `plan` thiếu hoặc lạ: Annie vẫn nói, cảnh không trống trơn, không có hình sai.
3. Xoay máy khi đang trong bài: bố cục đổi, bài không mất chỗ.
4. Mất WebGL giữa chừng: về Annie SVG và nút thường, giọng nói không ngắt.
5. Bé chọn đáp án khi Annie còn đang nói, hoặc chạm hai lần: chỉ gửi một kết quả.

## Task 1 (logic, model nhỏ): contract + compileStage
**Files:** `packages/contracts/src/index.ts`, `packages/contracts/test/*`, `packages/edukit/src/stage/{index,compile,vocab}.ts`, `packages/edukit/package.json` (subpath `./stage`), `packages/edukit/test/stage-*.test.ts`, `apps/web/src/voice/{toolCalls,persona}.ts`, `apps/web/src/server/plan.ts` và test của chúng.
**Produces:** `compileStage(plan: VisualPlan): StageScript | null`, `propOf(text: string): PropKey | null`, export cùng mọi kiểu từ `@proannie/edukit/stage`. `quiz.choices` (≤3) và `things` (≤5) tùy chọn trong contract.
**Luật:** toàn bộ §3, §5, §6 của tài liệu kiến trúc, kể cả bốn lỗi phải chặn.
**Test:** 40 kế hoạch (`apps/web/bench/plans.ts` chép làm fixture, và `mockScript.ts`), mỗi `kind` ít nhất một ca đủ và một ca thiếu; `null` khi thiếu; đồng hồ 1–12; số trong "2 hay 4"; đáp án hai vật → `voice`; `bad_math` → `voice`; đúng một đáp án `correct`; không ném lỗi với `data` rác.

## Task 2 (3D, Opus): lõi bàn học
**Files:** `apps/web/src/world/desk/{createDesk,room,camera,kit,controls,quality,home,sets}.ts`.
**Produces:** `createDesk` đúng `CreateDesk`; `kit.ts` (vật liệu, hình học, `disposeTree`); `sets.ts` chứa giao diện `DeskSet` mà mọi bộ cảnh theo, và bảng đăng ký nạp động; cảnh `home`, `aside`, trạng thái nghe.

## Task 3 (3D, Opus): Annie
**Files:** `apps/web/src/world/desk/{annie,annieMoves}.ts`.
**Produces:** `createDeskAnnie()` với `group`, `setState`, `lookAt(point)`, `pointAt(point)`, `hold(prop)`, `play(action, slow, onEnd)`, `update(t, dt)`, `dispose()`.

## Task 4 (3D, Opus): đồ vật
**Files:** `apps/web/src/world/desk/props/*`, `apps/web/src/world/desk/paperArt.generated.ts` và test sinh ra nó.
**Produces:** `makeProp(key: PropKey, opts?: { size?: number }): DeskProp` cho MỌI khóa PICTURE_CATEGORIES; khoảng 24 vật hay gặp nặn riêng, còn lại là bìa nhiều lớp.

## Task 5 (3D, Opus): sân khấu câu trả lời
**Files:** `apps/web/src/world/desk/stages/{groups,lineup,trail,hero,blocks,quiz}.ts`.

## Task 6 (3D, Opus): thiên nhiên
**Files:** `apps/web/src/world/desk/stages/nature*.ts`. Đủ 5 địa hình và mọi khóa DIORAMA_FX.

## Task 7 (3D, Opus): sổ vẽ và gấp giấy
**Files:** `apps/web/src/world/desk/board/*`. Cảnh `board` (nét sáp cho bài vẽ, giấy gấp cho ngôi sao) và `show`.

## Task 8 (logic, model nhỏ): nối vào app
**Files:** `apps/web/src/world/{AnnieDesk.tsx}`, `apps/web/app/talk/*`, `apps/web/app/ConsentScreen.tsx`, `apps/web/app/howto/HowtoScreen.tsx`, `apps/web/src/session/useTalk.ts`, `apps/web/app/desk.css`, `apps/web/app/layout.tsx`, test liên quan.
**Luật:** `/talk` không gọi `useIllustration`; `onStageAction` tách thành `answerQuiz(choice)`; hotspot HTML; chìa khóa giữ 1 giây; không WebGL thì nút thường.

## Task 9: chấm và sửa tới khi đạt
Chụp thật bằng `ui-audit.mjs`, ba vai chấm, sửa, lặp lại; điều kiện dừng ở mục "Điều kiện đạt" của spec.
