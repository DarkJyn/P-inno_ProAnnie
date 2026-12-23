# Annie đồng hành, mốc 1: ba bài bằng tiếng và chạm. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bé chọn một trong ba bài ngay trên `/talk`, làm trọn bài với Annie bằng tiếng nói và hai hình chạm, chưa cần mic.

**Architecture:** Bài học là dữ liệu có schema trong `contracts`. `LessonPlayer` là hàm thuần (trạng thái, sự kiện) → (trạng thái, việc cần làm); hook `useLesson` thực hiện các việc đó (phát tiếng, cho Annie diễn, chạy hình gấp giấy). Annie 3D có thêm chân, khớp gối, bóng, mũ; tư thế là hàm thuần theo thời gian.

**Tech Stack:** TypeScript, zod 4, React 19, Next 16, three 0.170, vitest 5. Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-23-companion-lessons-design.md` (mục 5, 6.3, 7.1–7.3, 7.6; mục 11 bước 1–2)

**Ngoài mốc này:** nghe bằng Soniox, hỏi chen giữa bài, `/api/voice/turn`, Claude soạn bài, gỡ Gemini, cổng người lớn. Mỗi phần có kế hoạch sau. Bản trên server giữ nguyên Gemini theo ý chủ dự án; nhánh này không tự deploy.

## Global Constraints

- Mọi chữ hướng tới người dùng bằng tiếng Việt. Màn của bé không bắt đọc chữ.
- Mỗi câu của bước ≤ 15 từ. Bài có 3–7 bước. Bài cho 4–6 tuổi; `ageBand` mới `"4-5"`, giá trị cũ giữ nguyên.
- Khen nỗ lực, không khẳng định kết quả Annie không thấy ("đúng rồi", "chuẩn rồi" bị cấm). Không giục, không níu bé ở lại.
- Hai hình chạm: ngôi sao = xong, bàn tay = giúp; vùng chạm ≥ 96 px.
- Production nạp bài xanh `auto`/`reviewed`, bài vàng chỉ khi `reviewed`. Dev nạp cả `draft` và hiện dấu nháp.
- Khi bài đang chạy: không mở mic, không gửi gì tới Gemini.
- Tôn trọng `prefers-reduced-motion`. Không có WebGL vẫn làm trọn bài bằng tranh.
- Không in, không commit key. Không commit các file chưa theo dõi của chủ dự án.

## Review Focus

- Tiếng không phát được (file 404, không có giọng Việt, autoplay bị chặn): bài vẫn đi tiếp, không kẹt. → Task 3
- Bé chạm sao liên tục nhiều lần: chỉ sang một bước. → Task 2
- Bé về nhà giữa câu, tiếng cũ kết thúc muộn: không đẩy bài mới. → Task 5
- Chuyển tab giữa bài: đồng hồ im lặng không nhảy cóc sang ngủ. → Task 5
- Mất WebGL giữa màn Annie làm mẫu: bước vẫn kết thúc được. → Task 5

---

### Task 1: Dữ liệu bài học và ba bài

**Files:**
- Create: `packages/contracts/src/lesson.ts`; `apps/web/src/lessons/{star,football,bike,common,index}.ts`
- Modify: `packages/contracts/src/index.ts` (export; `AGE_BANDS` thêm `"4-5"` đầu danh sách), mọi `Record<AgeBand, …>` mà typecheck báo thiếu (nhãn `"4-5"`: "Mầm non")
- Test: `packages/contracts/test/lesson.test.ts`, `apps/web/test/lessons/content.test.ts`

**Interfaces — Produces:**
- `lessonSchema`, `type Lesson`, `type LessonStep`, `ANNIE_ACTIONS = ["balance","kick","helmet","brake","cheer","wait","sleep"]`, `type AnnieAction` (đúng mục 7.1 của spec)
- `lessonsFor(production: boolean): Lesson[]`; `isDraft(l: Lesson): boolean`
- `COMMON`: `{hello, waiting, watchAgain, callAdult, sleeping, welcomeBack, bye, share}` đều là `string`
- `lessonLines(l: Lesson): string[]` = mọi câu sẽ được đọc

- [ ] **Step 1: Test** schema từ chối 2 bước, 8 bước, câu 16 từ; nhận bài hợp lệ. Test nội dung cho cả ba bài: parse được; mọi `picture` thuộc `PICTURE_KEYS`; không câu nào khớp `/đúng rồi|chuẩn rồi|nhanh lên|sai rồi/i`; bài sao có 7 bước, các `show.step` lần lượt `0,2,3,4,6,7,9`; `lessonsFor(true)` là `["star","football"]`; `lessonsFor(false)` có thêm `"bike"`; mọi bước xe đạp có `adult: true`.
- [ ] **Step 2:** Chạy, thấy fail vì thiếu module.
- [ ] **Step 3:** Viết schema và nội dung. Sao: `hands/slow/green`, các bước 1 (cắt giấy), 3, 4 và 7 có `adult`. Bóng: `body/quick/green`, 5 bước: dọn chỗ, `balance`, đưa chân, `kick`, đá nhẹ tới gối. Xe: `prepare/slow/yellow/draft`, 5 bước: mũ, `balance`, `brake`, dừng khi ba mẹ gọi, "ra ngoài cùng ba mẹ". Sao và bóng dùng `review: auto` ghi `checks: "content.test.ts"`.
- [ ] **Step 4:** `npm test` hai workspace và `npm run typecheck` đều pass. Nếu test asset báo cũ thì tạo lại theo CLAUDE.md.
- [ ] **Step 5:** Commit `feat(lessons): schema bài học và ba bài mẫu`.

### Task 2: `LessonPlayer`

**Files:** Create `apps/web/src/lessons/player.ts`; Test `apps/web/test/lessons/player.test.ts` (môi trường node)

**Interfaces:**
- Consumes: `Lesson`, `COMMON`
- Produces:

```ts
type Phase = "intro" | "material" | "demo" | "waiting" | "talking" | "praise" | "ending" | "asleep" | "done";
interface PlayerState { lesson: Lesson; phase: Phase; index: number; waitedMs: number; nudges: number; helps: number; slow: boolean; audioDone: boolean; demoDone: boolean; cue: number }
type LessonEvent = { type: "audioEnded" | "demoEnded"; cue: number } | { type: "tick"; ms: number }
  | { type: "tap"; what: "star" | "hand" | "annie" | "home" };
type Effect = { type: "speak"; text: string; cue: number } | { type: "demo"; step: number; slow: boolean; cue: number }
  | { type: "finish" };
startLesson(lesson: Lesson, greet: boolean): { state: PlayerState; effects: Effect[] }
advance(state: PlayerState, ev: LessonEvent): { state: PlayerState; effects: Effect[] }
```

`cue` tăng mỗi lần nói; `audioEnded`/`demoEnded` mang cue cũ bị bỏ qua. `spoken` và `micLost` của spec thêm ở mốc 2, dùng lại các nhánh của `tap`.

- [ ] **Step 1: Test** từng luật:
  - intro → từng món đồ → demo bước 0; chỉ sang `waiting` khi **cả** tiếng và làm mẫu xong.
  - `tap star` ở `waiting` → `praise`, xong tiếng → demo bước kế; `tap star` lần nữa trong `praise` không đổi gì.
  - Bước cuối → `ending` → nói `COMMON.share` → `done` + `finish`.
  - `tap hand`: lần 1 `hints[0]` và làm mẫu chậm, lần 2 `hints[1]`, từ lần 3 `COMMON.callAdult`; không đổi bước.
  - Im lặng `quick` 10/25/45/90 s, `slow` 25/60/120/240 s → `waiting`, `watchAgain` + demo chậm, `callAdult`, `asleep`. Đồng hồ chỉ chạy ở `waiting`.
  - `asleep` + chạm bất kỳ (trừ home) → `welcomeBack` và làm mẫu lại đúng bước đó.
  - `tap star` trong `demo` (bé đã biết làm) → `praise`.
  - `tap home` ở mọi phase → nói `COMMON.bye`, rồi `finish`.
- [ ] **Step 2:** Fail. **Step 3:** Viết hàm. **Step 4:** Pass. **Step 5:** Commit `feat(lessons): LessonPlayer`.

### Task 3: Tiếng thu sẵn và script tạo tiếng

**Files:** Create `apps/web/src/lessons/voice.ts`, `apps/web/src/lessons/clips.json` (`{"voice":null,"clips":{}}`), `apps/web/bench/lesson-audio.bench.ts`; Test `apps/web/test/lessons/voice.test.ts`

**Interfaces — Produces:** `createLessonVoice(): { say(text: string, onEnd: () => void): void; stop(): void }`. `onEnd` gọi **đúng một lần**, không gọi sau `stop()`.

- [ ] **Step 1: Test:** có clip → phát `/lessons/<file>`; clip `error` hoặc `play()` bị từ chối → giọng trình duyệt; không có `speechSynthesis` → `onEnd` sau `max(900, 60 × số ký tự)` ms; giọng trình duyệt không báo kết thúc → chốt sau `4000 + 120 × số ký tự` ms; `stop()` → không gọi `onEnd`. Test phủ: khi `clips.voice` khác null thì mọi câu của `lessonLines` + `COMMON` phải có clip và file tồn tại (bỏ qua khi null).
- [ ] **Step 2:** Fail. **Step 3:** Viết. Script đọc `SONIOX_API_KEY` và `SONIOX_VOICE`, gọi TTS của Soniox, ghi `public/lessons/<sha256 16 ký tự đầu>.<đuôi>` và `clips.json`; thiếu key thì dừng với lời nhắc, không in key. Xác nhận định dạng REST bằng tài liệu Soniox trước khi viết; chưa chạy được tới khi có key.
- [ ] **Step 4:** Pass. **Step 5:** Commit `feat(lessons): tiếng thu sẵn có đường lùi`.

### Task 4: Annie có chân và biết làm mẫu

**Files:** Create `apps/web/src/world/annieMoves.ts`; Modify `apps/web/src/world/{annieScene.ts,AnnieWorld.tsx}`; Test `apps/web/test/world/annie-moves.test.ts`

**Interfaces — Produces:**
- `poseFor(action: AnnieAction, t: number): Pose` với t ∈ [0,1]; `Pose = {hipL,hipR,kneeL,kneeR,armL,armR,armFwd,lean,tilt,hop,ball: null | {x,y,z}, helmet: null | number, eyesShut}`; `ACTION_MS: Record<AnnieAction, number>`; chậm = ×1.6
- `AnnieWorldHandle.play(action: AnnieAction | null, slow: boolean, onEnd: () => void)`
- `AnnieWorld` prop `move?: { action: AnnieAction; slow: boolean; id: number } | null`, `onMoveEnd?: (id: number) => void`

- [ ] **Step 1: Test:** mọi giá trị hữu hạn với t = 0…1 bước 0,05; mọi action trừ `sleep`, `wait`, `helmet` về lại tư thế đứng ở t = 1; `kick`: bóng nằm yên tới khi chân chạm rồi x hoặc z tăng đều; `balance`: đúng một chân nhấc; `helmet`: hạ xuống 0 ở t = 1.
- [ ] **Step 2:** Fail. **Step 3:** Viết; chân = nhóm hông → đùi → gối → cẳng → giày, ở tư thế đứng giày đúng chỗ cũ để neo không đổi. `setStill(true)`: hiện tư thế giữa động tác rồi gọi `onEnd` sau `ACTION_MS`.
- [ ] **Step 4:** Pass; chụp từng động tác bằng trình duyệt thật và xem ảnh. **Step 5:** Commit `feat(world): Annie có chân, bóng, mũ`.

### Task 5: Nối vào `/talk`

**Files:** Create `apps/web/src/lessons/{useLesson.ts,LessonBoard.tsx}`; Modify `apps/web/app/talk/TalkScreen.tsx`, `apps/web/src/session/useTalk.ts`, `apps/web/app/app-v4.css`; Test `apps/web/test/lessons/lesson-flow.test.tsx`

**Interfaces — Produces:**
- `useLesson({ world: boolean, voice? }): { lesson, state, move, start(l), tap(what), moveEnded(id) }`
- `Talk.suspend(): void`: dừng phiên, tắt rảnh tay, xoá hình và phụ đề
- `<LessonBoard lesson state onDemoEnd />`: bài `guide` chạy lần lượt các bước hình từ bước trước tới `show.step` bằng `HowtoStage`; còn lại hiện `picture`

- [ ] **Step 1: Test** (jsdom, voice giả): chạm thẻ bài → `session.stop` được gọi, không có `fetch`; chạm sao qua hết bài bóng → về màn chào; nút sao/tay có `aria-label` "Xong rồi" / "Giúp bé"; thoát giữa câu rồi mở bài khác, `onEnd` cũ không đổi gì; `document.hidden` → tick không cộng; `world` từ true sang false giữa demo → bước vẫn sang `waiting`; production không có thẻ xe đạp.
- [ ] **Step 2:** Fail. **Step 3:** Viết. Thẻ "Làm theo Annie" thay bằng các thẻ bài đặt đầu lưới, còn 4 câu hỏi gợi ý. Bài `body`: `data-scene="play"`, Annie to ở giữa. Bài `hands`: bảng hình như `data-scene="lesson"`. Trong bài, khay dưới thay nút mic bằng hai hình 112 px. Trang `/howto` giữ nguyên ở mốc này.
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run build -w apps/web` pass. Chụp 1280×800 và 800×1280, cả ba bài, và chạy trọn từng bài trong trình duyệt thật.
- [ ] **Step 5:** Commit `feat(talk): ba bài làm cùng Annie`, push nhánh.

---

## Sửa sau rà soát độc lập (khác với các bước ở trên)

- Món đồ cũng chờ bé: `phase: "material"` thay bằng `part: "material" | "step"`; bé chạm sao mới sang món kế. Im lặng theo mốc `slow`.
- Sao và tay chỉ có tác dụng khi câu hướng dẫn đã nói xong. Gợi ý không bị cắt ngang, hết hai gợi ý và lời mời ba mẹ thì quay vòng.
- Chạm Annie khi đang chờ, nhắc lần 2 và khi thức dậy đều nói lại câu hướng dẫn. Bỏ `COMMON.watchAgain`.
- Production ẩn thẻ bài khi máy không có tiếng thu sẵn lẫn giọng Việt.
- Đá bóng còn 4 bước, xe đạp còn 4 bước ("ra ngoài" thành lời kết). Lời khen chỉ nói về nỗ lực.

Để lại: giữ màn hình sáng khi bé làm chậm; dùng chung một thẻ Audio cho iPad; tranh mũ khi không có 3D; "Annie ơi" tự bật lại sau bài; chữ trong hộp thông tin ba mẹ; test `suspend()` với phiên live và rảnh tay.
