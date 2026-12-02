# Tối ưu chi phí và thời gian cho Illustrator + Diorama: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Mỗi lần vẽ chỉ gửi prompt của đúng `kind`, và AI viết chương trình Diorama thật ngắn (chỉ khóa), phần còn lại lấy từ `plan` và bảng từ vựng.

**Architecture:** EduKit sinh prompt + schema theo từng kind từ một thư viện con (`Scene` + component của kind + `Quiz` + `Picture`). `Diorama` nhận bước dạng rút gọn và tự bù nhãn / hình từ context kế hoạch và từ vựng. Luật kiểm Diorama là module thuần của EduKit (`@proannie/edukit/rules`), app truyền vào Illustrator qua config nên Illustrator không phụ thuộc EduKit.

**Tech Stack:** TypeScript, zod, `@openuidev/react-lang`, vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-diorama-3d-design.md` mục 4.9.

## Global Constraints

- Chữ hiển thị cho người dùng là tiếng Việt có dấu.
- Không sửa tay `apps/web/src/stage/illustratorAssets.generated.ts`; sinh lại bằng `cd apps/web && UPDATE_ILLUSTRATOR_ASSETS=1 npx vitest run test/app/illustrator-assets.test.ts`.
- Không đổi contract `VisualPlan`, không đổi model, không làm bộ nhớ đệm theo câu hỏi.
- Không ghi nội dung kế hoạch ra log (chỉ số đếm).
- Dạng đầy đủ `{label, picture, fx}` và `{question, answer}` của Diorama vẫn chạy.
- Không chạy benchmark Gemini thật (chưa được phép); chỉ cập nhật mã benchmark.

## Review Focus

1. AI viết lẫn dạng rút gọn và dạng đầy đủ trong cùng một `steps`: mọi bước vẫn phải hiện đúng.
2. Hình cũ đang lưu / fixture ở dạng đầy đủ: nhãn của chính nó thắng nhãn từ kế hoạch.
3. Không có context kế hoạch (Thư viện hình, test): thẻ bước vẫn có nhãn (mặc định của hiệu ứng) và hình.
4. Kind không phải hiện tượng mà AI vẫn viết `Diorama(`: bị chặn bởi schema theo kind và rơi về hình dự phòng.
5. Số bước của Diorama lệch `plan.steps`: rơi về hình 2D dựng từ `plan.steps`, không phải fixture mưa.

---

### Task 1: Khóa hình thuần + từ vựng có hình và nhãn mặc định

**Files:** Create `packages/edukit/src/pictures/keys.ts`; Modify `pictures/index.tsx`, `diorama/vocab.ts`, `diorama/state.ts`; Test `test/diorama-vocab2.test.ts`, `test/picture-keys.test.ts`.

**Produces:**
- `pictures/keys.ts` (không import React): `PICTURE_CATEGORIES`, `PICTURE_KEYS`, `normalizePictureKey(raw): string`, `canonicalPictureKey(raw): string | null` (khóa chuẩn sau bí danh / số nhiều; null nếu lạ), `guessPicture(text): string | null` (dò từ và cặp từ tiếng Việt trong câu qua bí danh, lấy khóa đầu tiên).
- `FxDef` thêm `picture: string` (khóa Picture hợp lệ) và `label: string` (tiếng Việt, tối đa 6 từ) cho cả 25 hiệu ứng.
- `state.ts` chỉ import từ `pictures/keys` (không kéo React).

Steps: test đỏ (mọi fx có `picture` hợp lệ và `label`; `guessPicture("Hơi nước bay lên") === "steam"`, `guessPicture("Mây nặng, mưa rơi") === "cloud"`, câu lạ → null; `index.tsx` vẫn xuất các tên cũ) → làm → xanh → commit.

### Task 2: Chương trình Diorama rút gọn + context kế hoạch

**Files:** Create `packages/edukit/src/diorama/compact.ts`, `packages/edukit/src/plan.tsx`; Modify `components/Diorama.tsx`, `index.ts`; Test `test/diorama-compact.test.ts`, `test/diorama.test.tsx`.

**Produces:**
- `expandSteps(raw: unknown, place: DioramaPlace, planSteps?: readonly string[]): {label: string; picture?: string; fx: string[]}[]`
  - phần tử là chuỗi → như mảng một phần tử; mảng chuỗi → khóa hiệu ứng (biết tới ở bất kỳ địa hình nào) vào `fx`, khóa hình đầu tiên vào `picture`; object → giữ nguyên.
  - `label` = nhãn của chính nó → `planSteps[i]` → nhãn mặc định của hiệu ứng đầu → `""`.
  - `picture` = của chính nó → hình mặc định của hiệu ứng đầu (hiệu ứng `standee` không cấp hình).
- `expandQuiz(raw: unknown, planQuestion?: string): {question: string; answer: string} | null` (chuỗi = khóa đáp án).
- `PlanProvider({plan, children})`, `usePlanInfo(): {steps: readonly string[]; question: string}` (không có provider → rỗng).
- `Diorama` props: `steps: (string | string[] | {label, picture?, fx?})[]`, `quiz: string | {question, answer}`, `things: (string | {picture, label?})[]`. Nút loa của câu đố ẩn khi không có câu hỏi.

Steps: test đỏ cho `expandSteps` / `expandQuiz` (các ca ở Review Focus 1–3) và test jsdom: `Diorama("coast", [["sun_shine"], ["evaporate"]], true, "steam")` trong `PlanProvider` cho `aria-label` "Bước 1: <plan.steps[0]>"; không provider → nhãn mặc định → làm → xanh → commit.

### Task 3: Prompt và schema theo kind

**Files:** Modify `components/Scene.tsx` (thêm `makeScene(children)`), `library.ts`, `prompt.ts`, `fixtures/dioramas.ts` (cảnh mẫu dùng làm fixture / ví dụ chuyển sang dạng rút gọn), `index.ts`; Test `test/prompt.test.ts`, `test/fixtures.test.ts`.

**Produces:**
- `KIND_COMPONENTS: Record<VisualKind, readonly string[]>` (component chính; `process_steps` / `cycle` thêm `"Diorama"`).
- `edukitLibraryFor(kind)`, `edukitJSONSchema(kind?)`, `edukitPrompt(kind?)` (không tham số = thư viện đầy đủ như cũ).
- Prompt theo kind chỉ chứa: `Scene`, component của kind, `Quiz`, `Picture`; luật chung + luật riêng của kind; ví dụ của kind. Từ vựng Diorama chỉ nằm ở luật (một lần), không lặp trong mô tả props.

Steps: test đỏ: prompt `counting` không chứa `Diorama(`, `evaporate`, `ProcessSteps(`; prompt `cycle` chứa mọi địa hình, hiệu ứng, vật chạm được và ví dụ dạng rút gọn; `edukitPrompt("counting").length < 9000`, `edukitPrompt("cycle").length < 13500`; mọi fixture hợp lệ với schema của kind mình; fixture `counting` KHÔNG hợp lệ với schema `cycle` → làm → xanh → commit.

### Task 4: Luật kiểm Diorama và hình dự phòng theo kế hoạch (thuần)

**Files:** Create `packages/edukit/src/rules.ts`; Modify `packages/edukit/package.json` (`exports["./rules"]`); Test `test/rules.test.ts`.

**Produces** (không import React):
- `checkDiorama(props: {place?: unknown; steps?: unknown; quiz?: unknown}, plan: {steps?: readonly string[]; quiz?: {answer: string}}): {ok: boolean; unknown: number; quiz: "none" | "ok" | "drop" | {answer: string}}`
  - `ok = false` khi `plan.steps` có ≥ 2 bước và số bước khác nhau.
  - `unknown` = số khóa địa hình / hiệu ứng / hình lạ.
  - `quiz`: đáp án có mặt ở bước cuối → `"ok"`; không thì thử khớp `plan.quiz.answer` với nhãn tiếng Việt của một vật đang có mặt → `{answer: key}`; không được → `"drop"`.
- `planFallbackProgram(plan: VisualPlan): string | null`: với `cycle` / `process_steps` có ≥ 2 bước trả `root = Scene(topic, [main], icon)` + `main = Cycle|ProcessSteps([{label, picture}])`, hình đoán bằng `guessPicture`; kind khác → null.

Steps: test đỏ → làm → xanh → commit.

### Task 5: Illustrator dùng prompt theo kind, luật kiểm và hình dự phòng mới

**Files:** Modify `packages/illustrator/src/illustrator.ts`, `patch.ts`, `index.ts`; Test `test/illustrator.test.ts`.

**Consumes:** hình dạng hàm ở Task 4.
**Produces:** `IllustratorConfig` thêm
- `byKind?: Partial<Record<VisualKind, {systemPrompt: string; schema: object}>>` (có thì dùng thay `systemPrompt` / `schema` cho kind đó);
- `planFallback?: (plan) => string | null` (có kết quả thì dùng thay fixture);
- `checkDiorama?: (props, plan) => verdict`. `ok=false` → hình dự phòng; `quiz={answer}` → nối câu lệnh định nghĩa lại Diorama với đáp án đó; `unknown > 0` hoặc `quiz="drop"` → `console.warn` chỉ có số đếm.
- `patch.ts`: `dioramaQuizFix(text, schema, plan, check): {ok: boolean; fix: string; unknown: number; dropped: boolean}`.

Steps: test đỏ (prompt của kind được gửi; component kind khác → fallback; lệch số bước → `planFallback`; đáp án sai được sửa bằng câu lệnh nối thêm) → làm → xanh → commit.

### Task 6: Nối vào app

**Files:** Modify `apps/web/test/app/illustrator-assets.test.ts` (sinh thêm `ILLUSTRATOR_BY_KIND`), `src/server/illustrator.ts`, `src/stage/VisualStage.tsx` (+ `plan` prop), `app/talk/TalkScreen.tsx`, `src/studio/TurnView.tsx`, `src/studio/Inspector.tsx`, `src/studio/analyze.ts` (`mainComponent(program): string | null`), `bench/visual.bench.ts`; sinh lại asset; Test `test/studio/analyze.test.ts`, `test/server/illustrator-real-assets.test.ts`.

Steps: test đỏ (`mainComponent` trả `Diorama` cho chương trình sa bàn; với asset thật: fixture mỗi kind qua cổng schema của kind mình, Diorama lệch số bước rơi về hình dựng từ `plan.steps`) → làm → sinh lại asset → toàn bộ test + typecheck → commit, push.

### Task 7: Tài liệu

Cập nhật spec 4.9 (trạng thái, số đo thật của prompt, các quyết định khác spec), `CLAUDE.md` phần EduKit nếu lệch, ghi nhớ dự án. Commit, push.
