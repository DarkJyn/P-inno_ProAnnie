# Diorama 3D, giai đoạn 1 (ví dụ mưa) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Câu hỏi "Vì sao trời mưa?" trên `/talk` (mock mode) hiện một sa bàn 3D: biển, hơi nước bốc lên, mây hình thành, mây xám và mưa rơi, chạy theo `focus_step`, có bản 2D dự phòng.

**Architecture:** Component EduKit mới `Diorama` (OpenUI Lang). Một hàm thuần đổi `(place, steps, n)` thành mô tả cảnh; component React lo bước hiện tại, thẻ bước và bản 2D; engine three.js được nạp động và chỉ nhận mô tả cảnh. Từ vựng (địa hình, hiệu ứng) nằm trong một bảng dữ liệu mà prompt, hàm trạng thái và engine cùng đọc.

**Tech Stack:** TypeScript, React 19, `@openuidev/react-lang`, zod, three.js ^0.170 (đã có ở `apps/web`), vitest (jsdom + node).

**Spec:** `docs/superpowers/specs/2026-12-02-diorama-3d-design.md` (mục 5, bước 1). Giai đoạn 2 và 3 có kế hoạch riêng sau khi người dùng xem xong giai đoạn 1.

## Global Constraints

- Làm trên nhánh `feat/diorama-3d`, chưa triển khai.
- Chữ hiển thị cho người dùng là tiếng Việt có dấu. Nhãn tối đa 6 từ.
- Không đổi `packages/contracts`, không đổi `apps/web/src/voice/persona.ts`, không sửa `apps/web/src/world/`.
- Không file model, không vật lý, không âm thanh mới. Dựng từ khối cơ bản của three.js.
- `three` chỉ được nạp qua `import()` động. Không file nào mà `packages/edukit/src/index.ts` kéo theo một cách tĩnh được `import ... from "three"`.
- `place` và `fx` là `string` trong schema; khóa lạ không được làm chương trình bị loại hay component ném lỗi.
- Tỉ lệ điểm ảnh: tối đa 1.5 khi cạnh ngắn của cửa sổ < 700px, ngoài ra tối đa 2. Một nguồn sáng đổ bóng.
- Không sửa tay `apps/web/src/stage/illustratorAssets.generated.ts`; sinh lại bằng `cd apps/web && UPDATE_ILLUSTRATOR_ASSETS=1 npx vitest run test/app/illustrator-assets.test.ts`.
- Giai đoạn 1 chỉ có địa hình `coast` và 5 hiệu ứng: `sun_shine`, `evaporate`, `cloud_form`, `cloud_dark`, `rain`.

## Review Focus

1. Đang stream: `steps` chưa có, là mảng rỗng, hoặc phần tử cuối mới có một nửa (`{label: "Hơi"`), `fx` là chuỗi thay vì mảng → không ném lỗi, vẽ những gì đã có. (Task 2)
2. `focus_step` lớn hơn số bước, hoặc tới trước khi bước đó stream xong → cảnh giữ bước cuối đang có, không trắng hình. (Task 1, Task 2)
3. Component bị gỡ khi `import()` engine chưa xong, hoặc `key` của Renderer đổi liên tục → không tạo engine mồ côi, không rò context WebGL. (Task 4)
4. Mất context WebGL giữa chừng, hoặc máy quá chậm → chuyển sang bản 2D, vẫn đúng bước đang focus. (Task 3, Task 4)
5. Model cho 1 bước, hoặc hơn 6 bước → 1 bước vẫn vẽ; bước thứ 7 trở đi bị bỏ. (Task 2)

---

### Task 1: Bảng từ vựng và hàm trạng thái cảnh

**Files:**
- Create: `packages/edukit/src/diorama/vocab.ts`
- Create: `packages/edukit/src/diorama/state.ts`
- Test: `packages/edukit/test/diorama-state.test.ts` (đầu file: `// @vitest-environment node`)

**Interfaces:**
- Produces:

```ts
// vocab.ts
export const DIORAMA_PLACES = ["coast"] as const;
export type DioramaPlace = (typeof DIORAMA_PLACES)[number];
export const DEFAULT_PLACE: DioramaPlace = "coast"; // giai đoạn 2 đổi thành "meadow"
export type FxGroup = "sky" | "cloud" | "precip";
export interface FxDef {
  group: FxGroup | null;                 // cùng nhóm thì cái sau thay cái trước
  places: readonly DioramaPlace[];       // địa hình chạy được
  needs?: string;                        // hiệu ứng phải có sẵn; thiếu thì tự thêm vào `settled`
  hint: string;                          // mô tả tiếng Anh ngắn cho prompt
}
export const DIORAMA_FX: Record<string, FxDef>;
export const PLACE_HINTS: Record<DioramaPlace, string>;
export function resolvePlace(raw: unknown): DioramaPlace;            // lạ → DEFAULT_PLACE
export function resolveFx(raw: unknown, place: DioramaPlace): string[]; // chuẩn hóa, lọc khóa lạ / sai địa hình, bỏ trùng

// state.ts
export interface DioramaStepInput { label?: unknown; picture?: unknown; fx?: unknown }
export interface SceneState {
  place: DioramaPlace;
  step: number;            // 1-based; 0 = chưa có bước nào
  active: string[];        // hiệu ứng của bước đang diễn
  settled: string[];       // kết quả còn lại của các bước trước, theo thứ tự xuất hiện
  standee: string | null;  // khóa Picture của bước đang diễn, chỉ khi `active` rỗng
}
export function sceneAt(place: unknown, steps: readonly DioramaStepInput[] | undefined, n: number): SceneState;
```

- Bảng `DIORAMA_FX` giai đoạn 1 (tất cả `places: ["coast"]`): `sun_shine` nhóm `sky`; `evaporate` nhóm `null`; `cloud_form` nhóm `cloud`; `cloud_dark` nhóm `cloud`, `needs: "cloud_form"` không áp dụng (nó tự là mây); `rain` nhóm `precip`, `needs: "cloud_form"`.
- Quy tắc `sceneAt`: `n` kẹp vào `[0, steps.length]`. `active` = `resolveFx` của bước n. `settled` = hiệu ứng của bước 1..n-1, bỏ cái đã có trong `active`, bỏ cái bị một hiệu ứng cùng nhóm xuất hiện sau thay thế (kể cả trong `active`). Nếu một hiệu ứng trong `active` hoặc `settled` có `needs` mà cả hai danh sách không có hiệu ứng nào cùng nhóm với `needs` thì thêm `needs` vào đầu `settled`. `standee` = `resolvePicture(step.picture)` (từ `../pictures`) khi `active` rỗng và n ≥ 1, ngoài ra `null`. `resolveFx` nhận chuỗi đơn như mảng một phần tử; chuẩn hóa bằng trim + lowercase + đổi `-` và khoảng trắng thành `_`.

- [ ] **Step 1: Viết test (chưa có code nên fail)**

```ts
const RAIN = [
  { label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"] },
  { label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"] },
  { label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"] },
  { label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"] },
];
it("cộng dồn các bước trước", () => {
  expect(sceneAt("coast", RAIN, 3)).toEqual({ place: "coast", step: 3, active: ["cloud_form"], settled: ["sun_shine", "evaporate"], standee: null });
});
it("cùng nhóm thì thay nhau: mây xám thay mây trắng", () => {
  const s = sceneAt("coast", RAIN, 4);
  expect(s.active).toEqual(["cloud_dark", "rain"]);
  expect(s.settled).toEqual(["sun_shine", "evaporate"]);
});
it("mưa mà chưa có mây thì mây tự có", () => {
  expect(sceneAt("coast", [{ fx: ["rain"] }], 1).settled).toEqual(["cloud_form"]);
});
it("khóa lạ: địa hình về mặc định, hiệu ứng bị bỏ, bước hiện tấm đứng", () => {
  const s = sceneAt("mars", [{ picture: "frog", fx: ["teleport"] }], 1);
  expect(s).toEqual({ place: "coast", step: 1, active: [], settled: [], standee: "frog" });
});
it("fx là chuỗi, viết hoa, gạch nối", () => {
  expect(sceneAt("coast", [{ fx: "Sun-Shine" }], 1).active).toEqual(["sun_shine"]);
});
it("n ngoài phạm vi và steps thiếu", () => {
  expect(sceneAt("coast", RAIN, 9).step).toBe(4);
  expect(sceneAt("coast", RAIN, -2).step).toBe(0);
  expect(sceneAt("coast", undefined, 1)).toEqual({ place: "coast", step: 0, active: [], settled: [], standee: null });
  expect(sceneAt("coast", [{ label: "Hơi" } as never, null as never], 2).step).toBe(2);
});
```

- [ ] **Step 2: Chạy** `cd packages/edukit && npx vitest run test/diorama-state.test.ts` → FAIL (không tìm thấy module).
- [ ] **Step 3: Viết `vocab.ts` và `state.ts`** theo Interfaces ở trên.
- [ ] **Step 4: Chạy lại** → PASS. Chạy `npm run typecheck -w packages/edukit` → không lỗi.
- [ ] **Step 5: Commit** `feat(edukit): từ vựng và hàm trạng thái cảnh cho Diorama`.

---

### Task 2: Component `Diorama` với bản 2D và điều khiển bước

**Files:**
- Create: `packages/edukit/src/components/Diorama.tsx`
- Create: `packages/edukit/src/diorama/useDioramaStep.ts`
- Modify: `packages/edukit/src/components/ProcessSteps.tsx` (tách phần thân thành `ProcessStepsView`)
- Modify: `packages/edukit/src/components/Cycle.tsx` (tách phần thân thành `CycleView`)
- Modify: `packages/edukit/src/components/Scene.tsx` (thêm vào `SCENE_CHILDREN` và `childRef`), `components/index.ts`, `library.ts` (nhóm "Explain"; sửa chú thích số component)
- Modify: `packages/edukit/src/components/v4.tsx` (thêm luật `.ek-dio-*` vào cuối `EDUKIT_V4_CSS`)
- Modify: `packages/edukit/test/prompt.test.ts` (`NAMES` thêm `"Diorama"`, "20" thành "21")
- Test: `packages/edukit/test/diorama.test.tsx` (jsdom)

**Interfaces:**
- Consumes: `sceneAt`, `SceneState`, `resolvePlace` (Task 1); `StepTile`, `ClayArrow` (`components/v2.tsx`); `useFocusStep`, `stepState` (`focus.tsx`); `Panel`, `pictureItem`, `arr`, `str` (`components/shared.tsx`).
- Produces:

```ts
// ProcessSteps.tsx / Cycle.tsx: phần JSX bên trong <Panel>, không đổi markup
export function ProcessStepsView(p: { steps: PictureItem[]; focus: number | null }): ReactElement;
export function CycleView(p: { steps: PictureItem[]; focus: number | null; center?: string }): ReactElement;

// useDioramaStep.ts
export const STEP_MS = 4000;
export const END_HOLD_MS = 2000;
/** Bước đang diễn (1-based, 0 khi count = 0). `enabled=false` (bản 2D, giảm chuyển động) thì không tự chạy. */
export function useDioramaStep(o: { count: number; focus: number | null; loop: boolean; enabled: boolean }): { step: number; replay(step: number): void };

// Diorama.tsx
export const MAX_DIORAMA_STEPS = 6;
export const Diorama; // defineComponent, name "Diorama"
/** Chỗ cắm canvas 3D; Task 4 thay bằng bản thật. Trả null = chưa dùng được 3D. */
export type DioramaCanvasProps = { state: SceneState; still: boolean; onFail(): void; onReady(): void };
```

- Props zod, đúng thứ tự vị trí: `place: z.string()`, `steps: z.array(pictureItem.extend({ fx: z.array(z.string()).optional() }))`, `things: z.array(z.object({ picture: z.string(), label: z.string().optional() })).optional()`, `loop: z.boolean().optional()`, `title: z.string().optional()`. Mô tả (`description`, `.describe`) bằng tiếng Anh như các component khác, liệt kê địa hình và hiệu ứng lấy từ `DIORAMA_PLACES`, `PLACE_HINTS`, `DIORAMA_FX`.
- Quy tắc `useDioramaStep`:
  - `focus != null`: `step = min(focus, count)`.
  - `focus == null` và `enabled`: bắt đầu ở 1, mỗi `STEP_MS` sang bước kế; ở bước cuối: `loop` thì về 1 sau `STEP_MS`, không thì sau `STEP_MS + END_HOLD_MS`.
  - `focus == null` và `!enabled`: `step = count` (mọi thứ đã diễn xong, cảnh tĩnh đầy đủ).
  - `replay(i)`: hiện bước i trong `STEP_MS`; sau đó nếu có focus thì về focus, không thì tự chạy tiếp từ i. `focus` đổi trong lúc replay thì bỏ replay ngay.
  - `count` tăng khi đang stream không làm đồng hồ về lại bước 1.
- Markup: `<Panel kind="diorama">` chứa `<div class="ek-dio" data-mode="2d|3d" data-place={place}>`.
  - `data-mode="2d"` (mặc định, và mọi lúc 3D chưa sẵn sàng): `loop ? <CycleView/> : <ProcessStepsView/>` với `focus` là focus thật (không tự chạy).
  - `data-mode="3d"`: `<div class="ek-dio-view">` chứa canvas (Task 4), bên dưới `<ol class="ek-dio-steps">`, mỗi bước là `<li><button type="button" class="ek-tap ek-dio-chip" data-step={i+1} aria-current={active ? "step" : undefined}>`: số thứ tự, `PictureGlyph` 28px, nhãn. Bấm gọi `replay(i+1)`.
  - Ở Task 2, chế độ 3D chưa bật được (không có canvas), nên test thẻ bước bằng cách export thêm `DioramaSteps` (hàng `<ol>`) và test trực tiếp.
- `steps` cắt còn `MAX_DIORAMA_STEPS`; phần tử không phải object bị bỏ.

- [ ] **Step 1: Viết test fail** trong `diorama.test.tsx`:

```tsx
const RAIN = `root = Scene("Vì sao trời mưa?", [rain], "rain")
rain = Diorama("coast", [{label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"]}, {label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"]}, {label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"]}, {label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"]}], [], true)`;

it("jsdom (không WebGL): bản 2D đủ 4 bước, dạng vòng vì loop", () => {
  const { container } = render(<Renderer response={RAIN} library={edukitLibrary} />);
  expect(container.querySelector('[data-ek="diorama"] .ek-dio')?.getAttribute("data-mode")).toBe("2d");
  expect(container.querySelectorAll(".ek-tile")).toHaveLength(4);
  expect(container.querySelector("[data-arrow]")).not.toBeNull();
});
it("focus_step làm nổi đúng bước", () => {
  const { container } = render(<FocusStepProvider step={2}><Renderer response={RAIN} library={edukitLibrary} /></FocusStepProvider>);
  expect(container.querySelector('.ek-tile[data-state="active"]')?.getAttribute("data-step")).toBe("2");
});
it("khóa lạ và dữ liệu méo không gây lỗi render", () => {
  const onError = vi.fn();
  render(<Renderer response={`root = Scene("X", [d])\nd = Diorama("mars", [{label: "Một", fx: "teleport"}])`} library={edukitLibrary} onError={onError} />);
  expect(onError.mock.calls.flatMap((c) => c[0]).filter((e: { code: string }) => e.code === "render-error")).toEqual([]);
});
for (const frac of [0.2, 0.4, 0.6, 0.8]) it(`cắt ở ${frac}: không ném lỗi`, () => {
  expect(() => render(<Renderer response={RAIN.slice(0, Math.floor(RAIN.length * frac))} library={edukitLibrary} isStreaming />)).not.toThrow();
});
it("hơn 6 bước thì chỉ vẽ 6", () => { /* 8 bước → 6 .ek-tile */ });
```

và cho `useDioramaStep` (dùng `vi.useFakeTimers()` + `renderHook`):

```tsx
it("tự chạy 1→2→3 rồi nối vòng", () => { /* count 3, loop true: 1; +4000 → 2; +4000 → 3; +4000 → 1 */ });
it("không loop: dừng thêm 2 giây ở bước cuối", () => { /* count 2: ở 2; +4000 → vẫn 2; +2000 → 1 */ });
it("focus thắng, kẹp theo count", () => { /* focus 9, count 4 → 4 */ });
it("replay khi có focus: diễn một lần rồi về focus", () => { /* focus 2; replay(4) → 4; +4000 → 2 */ });
it("focus mới hủy replay", () => { /* focus 2; replay(4); đổi focus 3 → 3 ngay */ });
it("enabled=false: đứng ở bước cuối, không tự chạy", () => { /* count 4 → 4; +20000 → 4 */ });
it("count tăng khi stream không về lại bước 1", () => { /* count 2, +4000 → 2; rerender count 3 → 2 */ });
```

- [ ] **Step 2: Chạy** `cd packages/edukit && npx vitest run test/diorama.test.tsx` → FAIL.
- [ ] **Step 3: Tách `ProcessStepsView` và `CycleView`** (chỉ di chuyển JSX, component cũ gọi lại chúng). Chạy `npx vitest run` trong `packages/edukit` → các test cũ vẫn PASS.
- [ ] **Step 4: Viết `useDioramaStep.ts`, `Diorama.tsx`, đăng ký vào `Scene.tsx` / `index.ts` / `library.ts`, thêm CSS `.ek-dio-*`** (khung nhìn tỉ lệ 16/10, bo góc 26px, nền trời nhạt; thẻ bước theo kiểu `.ek-tap` v4, thẻ đang diễn có vòng màu `C.primary`).
- [ ] **Step 5: Sửa `prompt.test.ts`** (21 component). Chạy `npx vitest run` trong `packages/edukit` → PASS toàn bộ; `npm run typecheck -w packages/edukit` → không lỗi.
- [ ] **Step 6: Commit** `feat(edukit): component Diorama với bản 2D và điều khiển bước`.

---

### Task 3: Engine three.js: địa hình `coast` và 5 hiệu ứng

**Files:**
- Modify: `packages/edukit/package.json` (thêm `three` cùng phiên bản với `apps/web/package.json`; thêm `@types/three` nếu `apps/web` có), chạy `npm install` ở gốc repo
- Create: `packages/edukit/src/diorama/quality.ts` (không import three)
- Create: `packages/edukit/src/diorama/engine/index.ts` (renderer, camera, ánh sáng, vòng vẽ, chất lượng)
- Create: `packages/edukit/src/diorama/engine/materials.ts` (hàm `clay`, cùng công thức với `apps/web/src/world/annieScene.ts:29-40`)
- Create: `packages/edukit/src/diorama/engine/coast.ts`
- Create: `packages/edukit/src/diorama/engine/weather.ts` (5 hiệu ứng)
- Create: `packages/edukit/src/diorama/engine/standee.ts`
- Test: `packages/edukit/test/diorama-quality.test.ts` (node), `packages/edukit/test/diorama-no-static-three.test.ts` (node)

**Interfaces:**
- Consumes: `SceneState`, `DioramaPlace` (Task 1).
- Produces:

```ts
// quality.ts
export type QualityTier = 0 | 1 | 2 | 3; // 1: bỏ bóng + nửa số hạt; 2: tỉ lệ điểm ảnh 1; 3: bỏ 3D
/** Gọi mỗi khung hình với dt (ms). Trả bậc hiện tại. Bỏ qua khung có dt > 500 (tab vừa quay lại). */
export function createFpsWatch(o?: { lowFps?: number; windowMs?: number }): { sample(dtMs: number): QualityTier };
// mặc định lowFps 24, windowMs 3000: hết mỗi cửa sổ, nếu fps trung bình < lowFps thì tăng một bậc (tối đa 3)

// engine/index.ts  (CHỈ nạp bằng import())
export interface DioramaEngine {
  setState(s: SceneState): void;
  setStill(still: boolean): void;      // giảm chuyển động: tư thế tĩnh, đổi bước bằng mờ chuyển
  setRunning(on: boolean): void;       // dừng / chạy vòng vẽ
  setYaw(rad: number): void;           // xoay sa bàn quanh trục đứng
  dispose(): void;
}
export function createDioramaEngine(canvas: HTMLCanvasElement, o: { onFail(): void }): DioramaEngine;
// onFail: mất context WebGL, hoặc createFpsWatch trả 3. Gọi tối đa một lần.

// engine/coast.ts
export interface PlaceAnchors { sea: THREE.Vector3; sun: THREE.Vector3; cloud: THREE.Vector3; ground: THREE.Vector3; center: THREE.Vector3 }
export function buildCoast(): { root: THREE.Group; anchors: PlaceAnchors; update(t: number): void };

// engine/weather.ts, engine/standee.ts
export interface FxInstance {
  object: THREE.Object3D;
  setLevel(level: 0 | 1 | 2, instant: boolean): void; // 0 tắt, 1 kết quả tĩnh nhẹ, 2 đang diễn
  update(t: number, dt: number): void;
  setQuality(tier: QualityTier): void;
  focus: THREE.Vector3;                                // chỗ camera lướt tới khi level = 2
}
export const FX_FACTORIES: Record<string, (a: PlaceAnchors) => FxInstance>; // đúng 5 khóa giai đoạn 1
export function createStandee(a: PlaceAnchors): { object: THREE.Object3D; show(picture: string | null): void; update(t: number, dt: number): void };
```

- Dựng cảnh (đơn vị cảnh, sa bàn rộng khoảng 10 × 6, nổi trên một đế đất sét bo tròn):
  - `coast`: biển bên trái (mặt nước xanh, gợn nhẹ bằng dịch chuyển đỉnh hoặc vài "sóng" hình xuyến), bờ cát, đồng cỏ, một dãy núi 2–3 đỉnh bên phải phía sau, sông uốn từ núi ra biển, 2–3 cây khối tròn.
  - `sun_shine`: mặt trời hình cầu vàng ở góc trên trái với tia là các thanh bo tròn quay chậm; ở mức 2 có vệt sáng mờ chiếu xuống biển và mặt biển sáng lên.
  - `evaporate`: các bọng hơi trắng mờ (instanced, khoảng 60) bay lên từ `sea` tới `cloud`, lắc ngang nhẹ, mờ dần khi tới nơi. Mức 1: còn khoảng một phần tư số bọng, chậm hơn.
  - `cloud_form`: đám mây gồm 6–8 khối cầu trắng tại `cloud`, mức 2 thì từng khối phồng ra lần lượt.
  - `cloud_dark`: cùng đám mây đó (dùng chung object với `cloud_form`) phồng to thêm khoảng 25% và chuyển màu sang xám xanh.
  - `rain`: giọt mưa dạng viên nang xanh (instanced, khoảng 250) rơi từ đáy mây xuống đất và biển, có vòng gợn nhỏ khi chạm mặt nước; sông sáng và chảy nhanh hơn.
  - Tấm đứng: tấm bo góc dày, mặt trước là khóa Picture vẽ lên `CanvasTexture` bằng emoji/chữ dự phòng (bản vẽ SVG đầy đủ thuộc giai đoạn 2), luôn quay về camera, nảy lên khi xuất hiện, tại `center`.
- `setState`: mỗi khóa hiệu ứng trong `FX_FACTORIES` nhận mức 2 nếu thuộc `active`, 1 nếu thuộc `settled`, 0 nếu không. Lần `setState` đầu tiên áp dụng `instant`. Camera phối cảnh góc nhìn chéo từ trên (khoảng 30° so với mặt đất), nhìn toàn sa bàn, lướt nhẹ (tối đa khoảng 12% quãng đường) về trung bình `focus` của các hiệu ứng mức 2, nội suy mềm khoảng 0.8 giây.
- Renderer: `alpha: true`, `antialias: true`, sRGB, `NeutralToneMapping`, môi trường `RoomEnvironment`, bóng mềm 1024. Kích thước theo `ResizeObserver` trên phần tử cha của canvas. `webglcontextlost` → `onFail`.
- `setRunning(false)` hủy `requestAnimationFrame`; `dispose` giải phóng geometry, material, texture, renderer và gỡ observer.

- [ ] **Step 1: Viết test fail**

```ts
// diorama-quality.test.ts
it("khung hình mượt thì giữ bậc 0", () => { const w = createFpsWatch(); let t: number = 0; for (let i = 0; i < 600; i++) t = w.sample(16.7); expect(t).toBe(0); });
it("chậm kéo dài thì hạ từng bậc, tối đa 3", () => {
  const w = createFpsWatch(); const run = (ms: number) => { let t: number = 0; for (let e = 0; e < ms; e += 50) t = w.sample(50); return t; };
  expect(run(3000)).toBe(1); expect(run(3000)).toBe(2); expect(run(3000)).toBe(3); expect(run(3000)).toBe(3);
});
it("bỏ qua khung dài bất thường", () => { const w = createFpsWatch(); expect(w.sample(5000)).toBe(0); });

// diorama-no-static-three.test.ts: duyệt đồ thị import tĩnh bắt đầu từ src/index.ts
// (đọc file, regex `from "\.{1,2}/...` và `import "\.{1,2}/..."`, bỏ qua import() động)
it("không file nào kéo tĩnh từ index.ts import three", () => { expect(filesImportingThree).toEqual([]); });
it("engine có import three (test không rỗng nghĩa)", () => { expect(read("src/diorama/engine/index.ts")).toMatch(/from "three"/); });
```

- [ ] **Step 2: Chạy** hai file test → FAIL.
- [ ] **Step 3: Thêm dependency, viết `quality.ts`, rồi engine** theo Interfaces và mô tả dựng cảnh.
- [ ] **Step 4: Chạy** `npx vitest run` trong `packages/edukit` → PASS; `npm run typecheck -w packages/edukit` → không lỗi.
- [ ] **Step 5: Commit** `feat(edukit): engine three.js cho Diorama (coast + mưa)`.

---

### Task 4: Gắn engine vào component

**Files:**
- Create: `packages/edukit/src/diorama/DioramaCanvas.tsx`
- Modify: `packages/edukit/src/components/Diorama.tsx`
- Test: `packages/edukit/test/diorama-canvas.test.tsx` (jsdom)

**Interfaces:**
- Consumes: `createDioramaEngine`, `DioramaEngine` (Task 3, qua `import("./engine")`); `DioramaCanvasProps`, `useDioramaStep` (Task 2); `sceneAt` (Task 1).
- Produces:

```ts
// DioramaCanvas.tsx
export function canWebGL(): boolean; // như apps/web/src/world/AnnieWorld.tsx:18-25
/** `load` để test thay engine giả; mặc định là () => import("./engine"). */
export function DioramaCanvas(p: DioramaCanvasProps & { load?: () => Promise<{ createDioramaEngine: typeof import("./engine").createDioramaEngine }> }): ReactElement;
```

- `Diorama` giữ `mode: "2d" | "3d"`, khởi đầu `"2d"`. Luôn render `<DioramaCanvas>` (ẩn bằng CSS khi 2D) trừ khi đã `onFail`; `onReady` → `"3d"`; `onFail` → `"2d"` vĩnh viễn cho lần mount đó. `useDioramaStep({ enabled: mode === "3d" && !reducedMotion })`. `state = sceneAt(place, steps, step)`.
- `DioramaCanvas`:
  - `canWebGL()` sai → gọi `onFail` trong effect, không nạp engine.
  - Nạp engine sau mount. Nếu đã unmount khi `import()` xong thì không tạo engine. Unmount → `dispose()`.
  - `state` đổi → `setState`. `still` đổi → `setStill`.
  - `IntersectionObserver` (nếu có) và `visibilitychange` → `setRunning(visible && !document.hidden)`.
  - Kéo bằng con trỏ trên canvas: `setYaw`, kẹp ±0.35 rad, thả ra thì tự về 0 trong khoảng 600ms. `touch-action: pan-y` để không chặn cuộn dọc.
  - Canvas `aria-hidden="true"`; nghĩa của hình do hàng thẻ bước mang.

- [ ] **Step 1: Viết test fail** (engine giả qua `load`; `HTMLCanvasElement.prototype.getContext` được mock trả object để `canWebGL()` đúng, trừ test đầu):

```tsx
it("không WebGL: gọi onFail, không nạp engine", async () => { /* load = vi.fn(); expect(onFail).toHaveBeenCalledTimes(1); expect(load).not.toHaveBeenCalled() */ });
it("có WebGL: tạo engine, onReady, đẩy state đầu tiên", async () => { /* fake.setState được gọi với state */ });
it("state đổi → setState; still đổi → setStill", async () => {});
it("unmount trước khi import xong: không tạo engine", async () => { /* load trả promise treo; unmount; resolve; expect(create).not.toHaveBeenCalled() */ });
it("unmount sau khi tạo: dispose đúng một lần", async () => {});
it("engine gọi onFail (mất context): Diorama về data-mode 2d và vẫn nổi đúng bước focus", async () => { /* render Diorama qua Renderer với focus 3 */ });
it("Diorama ở 3D: bấm thẻ bước 4 khi focus 2 → state.step 4, sau 4000ms về 2", async () => {});
```

  Để test hai dòng cuối, `Diorama.tsx` đọc hàm `load` từ một context nội bộ `DioramaLoadContext` (mặc định `undefined`), test bọc provider.

- [ ] **Step 2: Chạy** `npx vitest run test/diorama-canvas.test.tsx` → FAIL.
- [ ] **Step 3: Viết `DioramaCanvas.tsx`, nối vào `Diorama.tsx`.**
- [ ] **Step 4: Chạy** `npx vitest run` trong `packages/edukit` → PASS toàn bộ (kể cả `diorama-no-static-three`); typecheck không lỗi.
- [ ] **Step 5: Commit** `feat(edukit): Diorama chạy 3D, tự về 2D khi không dùng được`.

---

### Task 5: Fixture, prompt, asset sinh sẵn và kiểm tra trên trình duyệt

**Files:**
- Modify: `packages/edukit/src/fixtures/index.ts` (fixture `cycle`)
- Modify: `packages/edukit/src/prompt.ts`, `packages/edukit/src/index.ts`
- Modify: `packages/edukit/test/fixtures.test.ts`, `packages/edukit/test/prompt.test.ts`
- Regenerate: `apps/web/src/stage/illustratorAssets.generated.ts`
- Modify (nếu test web nào dựa vào `data-ek="cycle"` của fixture mưa): các file trong `apps/web/test/`

**Interfaces:**
- Consumes: `DIORAMA_PLACES`, `PLACE_HINTS`, `DIORAMA_FX` (Task 1); component `Diorama` (Task 2).
- Produces:

```ts
// prompt.ts
/** Kind được phép dùng Diorama thay cho component chính. */
export const DIORAMA_KINDS = ["process_steps", "cycle"] as const;
/** Ví dụ thêm trong prompt, ngoài fixture theo kind. */
export const PROMPT_EXTRA_EXAMPLES: readonly string[];
```

- Fixture `cycle` mới (chép nguyên văn):

```
root = Scene("Vì sao trời mưa?", [rain, quiz], "rain")
rain = Diorama("coast", [{label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"]}, {label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"]}, {label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"]}, {label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"]}], [], true)
quiz = Quiz("Mây được tạo từ gì?", [{label: "Hơi nước", picture: "steam"}, {label: "Khói", picture: "fire"}, {label: "Bông", picture: "cloud"}], "Hơi nước", "choose")
```

- `PROMPT_EXTRA_EXAMPLES` có một chương trình `Cycle` để model vẫn thấy cú pháp `Cycle` (chép nguyên văn):

```
root = Scene("Vòng đời của ếch", [cycle], "frog")
cycle = Cycle([{label: "Trứng ếch", picture: "egg"}, {label: "Nòng nọc", picture: "tadpole"}, {label: "Ếch con", picture: "frog"}, {label: "Ếch lớn đẻ trứng", picture: "frog"}], "pond")
```

  Trước khi chép, kiểm tra các khóa `egg`, `tadpole`, `frog`, `pond` có trong `PICTURE_KEYS`; khóa nào thiếu thì thay bằng khóa gần nghĩa nhất có sẵn (riêng `center` có thể bỏ).
- Luật mới thêm vào `RULES` (tiếng Anh, sinh danh sách từ bảng dữ liệu): với kind thuộc `DIORAMA_KINDS` và plan có từ 2 bước, nếu chủ đề là hiện tượng tự nhiên diễn được bằng một địa hình và các hiệu ứng liệt kê thì dùng `Diorama` thay component thường, mỗi bước mang `fx` của nó, `loop` = true cho `cycle`; không chắc thì dùng component thường; chỉ dùng khóa địa hình và hiệu ứng trong danh sách. Kèm danh sách `place: hint` và `fx: hint`.
- `edukitPrompt()` nối `PROMPT_EXTRA_EXAMPLES` sau các ví dụ theo kind.

- [ ] **Step 1: Sửa test trước**
  - `fixtures.test.ts`: `children[0].typeName` thuộc `[KIND_TO_COMPONENT[kind], ...(DIORAMA_KINDS.includes(kind) ? ["Diorama"] : [])]`; thêm `it("fixture cycle là sa bàn mưa", …)` khẳng định `typeName === "Diorama"`, `props.place === "coast"`, 4 bước, `props.loop === true`.
  - `prompt.test.ts`: prompt chứa từng phần tử của `PROMPT_EXTRA_EXAMPLES`, chứa `Cycle([`, chứa mọi khóa của `DIORAMA_FX` và `DIORAMA_PLACES`; mọi `PROMPT_EXTRA_EXAMPLES` parse không lỗi với `edukitJSONSchema()`.
- [ ] **Step 2: Chạy** `npx vitest run` trong `packages/edukit` → FAIL ở các test vừa sửa.
- [ ] **Step 3: Sửa fixture, `prompt.ts`, export trong `index.ts`.** Chạy lại → PASS.
- [ ] **Step 4: Sinh lại asset:** `cd apps/web && UPDATE_ILLUSTRATOR_ASSETS=1 npx vitest run test/app/illustrator-assets.test.ts` → PASS.
- [ ] **Step 5: Chạy toàn bộ:** ở gốc repo `npm test` và `npm run typecheck` → PASS. Test web nào hỏng vì fixture mưa không còn là `Cycle` thì sửa cho khớp hành vi mới (bản 2D trong jsdom vẫn là `CycleView` nên phần lớn giữ nguyên).
- [ ] **Step 6: Kiểm tra bằng mắt.** `npm run dev`, mở `/talk` ở mock mode (để trống `GEMINI_API_KEY` hoặc thêm `?mock=1`), hỏi "Vì sao trời mưa?". Xác nhận và chụp màn hình từng mục:
  1. Sa bàn 3D hiện trong khung hình, Annie 3D vẫn chạy.
  2. Bốn bước diễn đúng thứ tự theo lời Annie: nắng, hơi nước bốc lên từ biển, mây hình thành, mây xám và mưa.
  3. Bấm thẻ bước thì diễn lại bước đó; kéo ngang thì sa bàn xoay rồi tự về.
  4. Tắt WebGL (Chrome: `--disable-gpu --disable-software-rasterizer` hoặc ghi đè `getContext` trong DevTools) → bản 2D dạng vòng, không lỗi console.
  5. Bật giảm chuyển động trong DevTools (Rendering → Emulate `prefers-reduced-motion`) → cảnh tĩnh, đổi bước bằng mờ chuyển.
  6. CPU chậm 4× trong DevTools → chất lượng tự hạ, không treo.
  7. `/studio` và `/gallery` mở được, không lỗi console (giới hạn "một sa bàn 3D mỗi trang" thuộc giai đoạn 3; ghi lại nếu thấy nhiều canvas cùng chạy).
- [ ] **Step 7: Commit** `feat(edukit): fixture mưa dùng Diorama, prompt biết chọn Diorama`. Đẩy nhánh `feat/diorama-3d` lên GitHub.
- [ ] **Step 8: Dừng.** Gửi người dùng ảnh chụp và cách tự mở xem. Chờ góp ý về hình trước khi lập kế hoạch giai đoạn 2.
