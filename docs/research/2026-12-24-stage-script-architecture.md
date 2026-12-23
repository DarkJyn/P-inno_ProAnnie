# Kiến trúc hình 3D cho màn hình bé: bỏ lời gọi LLM thứ hai

## 1. Kết luận

**Chọn A + một phần nhỏ của D.** Một hàm thuần chạy ở trình duyệt đổi `VisualPlan` thành `StageScript`. Live model điền thêm hai trường chữ ngắn (`things`, `quiz.choices`). Không làm B và C ở bản đầu.

- `/talk` không gọi `/api/illustrate` nữa, và không dùng OpenUI để vẽ câu trả lời.
- 17 `VISUAL_KINDS` dồn về **6 sân khấu**: `groups`, `trail`, `nature`, `lineup`, `hero`, `blocks`.
- `/studio`, `/gallery`, `/lab/pipeline` giữ nguyên OpenUI.
- **Bỏ lời gọi thứ hai chỉ giảm khoảng 4–7% chi phí mỗi câu.** Lợi ích chính là độ trễ (bớt khoảng 1 s, p90 gần 2 s) và độ tin cậy.
- Khoản tiết kiệm lớn hơn là bỏ `focus_step` qua tool, thêm khoảng 20%. Nên làm ở bước sau.

Tôi đã viết bản thử của compiler và chạy trên 40 kế hoạch: 24 câu trong `bench/plans.ts` và 16 câu trong `mockScript.ts`. Repo không bị sửa.

| Kết quả bản thử | Số câu |
|---|---|
| Đủ dữ liệu dựng hình ngay | 31/40 |
| Thiếu, nhưng xử lý được bằng vật mặc định (3 câu) hoặc thêm một từ vào từ điển (1 câu) | 4/40 |
| Thiếu thật | 5/40 |
| Câu đố chạm được (chưa xét chất lượng phương án sai, xem §6) | 35/40 |
| Thời gian compile | khoảng 0,2 ms mỗi câu |

Năm câu thiếu thật: rửa tay, bộ phận con cá, 7 ngày trong tuần, bốn mùa, phân loại con vật.

Giới hạn: mẫu nhỏ và do người viết. Repo không lưu `VisualPlan` thật nào từ Live, nên phải đo lại với Live trước khi chốt tỉ lệ này.

## 2. So sánh bốn phương án

| | Phương án | Bằng chứng | Quyết định |
|---|---|---|---|
| A | Compiler thuần, không LLM | 35/40 dựng được. Từ vựng `DIORAMA_FX`, `sceneAt`, `quizOptions` đã là hàm thuần | **Làm** |
| B | LLM chỉ chọn enum, trả JSON | Trong 5 câu thiếu thật, phần lớn thiếu **mô hình** (khăn, vây, mang) hoặc **dữ kiện** (con nào vào nhóm nào). Chọn enum không tạo ra mô hình; dữ kiện thì Live điền được trong lời gọi sẵn có | **Chưa làm.** Xét lại nếu trên 15% câu thật trả `null` |
| C | Cache theo chủ đề | A tốn 0,2 ms nên không có gì để cache. Live viết lại `steps` mỗi lần nên tỉ lệ trúng sẽ thấp. Khóa cache còn chứa lời bé | **Không làm** |
| D | Live điền trường giàu hơn | Mọi token trong khai báo tool bị tính lại ở mỗi lượt con (trung bình 3,2 lượt/câu) | **Chỉ thêm hai trường chữ** |

**Đừng đưa enum hơn 130 khóa hình vào khai báo tool.** Ước tính 600 token × 3,2 lượt × $0,75/1M ≈ $0,0014 mỗi câu, bằng đúng lời gọi vừa bỏ. Hãy để Live viết danh từ tiếng Việt ("con vịt") rồi trình duyệt tra từ điển.

## 3. Sửa hợp đồng

```ts
// packages/contracts/src/index.ts
quizSchema:       + choices: z.array(z.string().min(1)).max(3).optional()  // gồm cả đáp án
visualPlanSchema: + things:  z.array(z.string().min(1)).max(5).optional()  // danh từ, đúng thứ tự bước
```

Phải sửa đồng thời, nếu không trường mới bị mất mà không báo lỗi:

- `liveFunctionDeclarations`: khai báo hai trường. Mô tả `data` ghi rõ tên khóa chuẩn cho từng kind.
- `normalizePlanArgs` trong `toolCalls.ts`: hiện dựng lại quiz với đúng ba trường nên sẽ xóa `choices`. Trường hỏng thì bỏ riêng trường đó.
- `cappedPlanSchema` trong `server/plan.ts`: thêm trần độ dài.
- `persona.ts`: một dòng hướng dẫn, ví dụ `things: ["quả táo"]`.

`data` hiện là `OBJECT` không khai báo thuộc tính, và tên khóa đã lệch nhau ngay trong repo: `{a,b,op}` và `{start,jump}`; `{groups,perGroup}` và `{total,groups,each}`; `{parts,shaded}` và `{numerator,denominator}`. Compiler phải nhận mọi tên này.

## 4. Kiểu `StageScript`

Đặt tại `packages/edukit/src/stage/`, export qua subpath `@proannie/edukit/stage`. Không import React, three hay OpenUI.

```ts
import type { VisualKind, VisualPlan } from "@proannie/contracts";
import type { DioramaPlace } from "../diorama/vocab";

/** Khóa chuẩn trong PICTURE_CATEGORIES. */
export type PropKey = string;

/** Một nhịp = một bước Annie nói. focus_step(n) → beats[n - 1]. */
export interface Beat {
  /** Chỉ số phần tử được diễn/làm nổi trong nhịp này. */
  items: number[];
  /** Chỉ cho stage "nature": khóa DIORAMA_FX đã lọc theo place. */
  fx?: string[];
  /** Chỉ cho "nature": vật diễn (nòng nọc bơi, lá nổi). */
  prop?: PropKey;
}

export interface StageChoice {
  /** Chữ gửi về Annie qua quizResultMessage. */
  label: string;
  correct: boolean;
  /** Đúng MỘT trong bốn trường sau. */
  prop?: PropKey;     // vật thật
  number?: number;    // khối số kèm từng ấy hạt để đếm
  glyph?: string;     // khối chữ (chỉ phonics)
  target?: string;    // khóa DIORAMA_TARGETS có sẵn trong cảnh
}

export interface StageQuiz {
  question: string;
  /** scene: chạm vật trong cảnh; props: 2–3 vật đặt trước mặt; voice: chỉ trả lời bằng lời. */
  mode: "scene" | "props" | "voice";
  choices: StageChoice[]; // rỗng khi mode = "voice"
}

/** Phần phải đoán hoặc bỏ. Chỉ để đếm, không chứa nội dung của bé. */
export type Gap = "item" | "numbers" | "beat_prop" | "choices" | "parts" | "bad_math";

interface StageBase {
  v: 1;
  kind: VisualKind;
  beats: Beat[];          // ≥ 1
  quiz: StageQuiz | null;
  gaps: Gap[];
}

export type StageScript = StageBase & (
  | { stage: "groups";
      layout: "mats" | "split" | "stacks" | "baskets";
      groups: { prop: PropKey; count: number; items?: PropKey[] }[];
      takeAway: number }                       // > 0: số vật được lấy đi
  | { stage: "trail";
      loop: boolean;
      nodes: { prop: PropKey | null; number?: number }[];
      hop?: { from: number; to: number } }
  | { stage: "nature"; place: DioramaPlace; loop: boolean }
  | { stage: "lineup"; items: { prop: PropKey; units: number }[] } // units 0 = cỡ tự nhiên
  | { stage: "hero";
      hero:
        | { type: "clock"; hour: number; minute: number }
        | { type: "cake"; parts: number; taken: number }
        | { type: "shapes"; shapes: PropKey[] }
        | { type: "thing"; prop: PropKey; parts: PropKey[] } }
  | { stage: "blocks"; parts: string[]; tone: string | null; word: string; prop: PropKey | null }
);

/** Thuần, đồng bộ, không ném lỗi. null = không đủ dữ liệu để vẽ đúng. */
export function compileStage(plan: VisualPlan): StageScript | null;

/** Tên tiếng Việt → khóa. Tên đứng sớm nhất thắng; cùng chỗ thì tên dài hơn thắng. */
export function propOf(text: string): PropKey | null;
```

Bản thử luôn trả `StageScript`; nhánh `null` là phần phải thêm theo §6.

## 5. 17 kind về 6 sân khấu

| Sân khấu | Dàn dựng vật lý |
|---|---|
| `groups` | Bàn dã ngoại. Vật thật rơi xuống tấm thảm, đĩa, cột hoặc giỏ |
| `trail` | Đường đá trên đồi. Annie hoặc ếch đi từ viên này sang viên kế; `loop` thì đường khép vòng |
| `nature` | Địa hình và thời tiết của Diorama, dựng ngay trong thế giới Annie |
| `lineup` | Các vật đứng cạnh nhau trên bệ gỗ, có hàng khối đo |
| `hero` | Một vật lớn ở giữa, camera lại gần |
| `blocks` | Khối gỗ chữ cái trượt vào khớp nhau |

| Kind | Sân khấu | Bé nhìn thấy | Kế hoạch đã có | Còn thiếu |
|---|---|---|---|---|
| `counting` | `groups/mats` | 3 táo rơi xuống, 2 táo lăn tới, gộp lại. Phép trừ: Annie nhấc bớt đi | `a, b, op`, số trong câu | Tên vật (`things`, mặc định táo) |
| `part_whole` | `groups/split` | Một đống tách sang hai đĩa | `whole, parts` | Tên vật |
| `equal_groups` | `groups/mats` | Phát lần lượt từng cái vào các đĩa | `groups`, `perGroup`/`each`/`total` | Tên vật |
| `sorting` | `groups/baskets` | Mỗi giỏ một nhóm, con vật nhảy vào giỏ của mình | Tên nhóm trong `steps` | **Thành viên từng nhóm**: `data.groups: string[][]` |
| `pictograph` | `groups/stacks` | Các cột vật chồng lên nhau | "Đếm táo: 5" trong `steps` | Không, nếu `steps` có số |
| `compare` (số) | `groups/stacks` | Hai cột cùng loại vật, cột cao hơn sáng lên | `left, right` | Không |
| `compare` (vật) | `lineup` | Voi cạnh kiến, đúng tương quan cỡ | Hai danh từ trong `topic` | Bảng cỡ tự nhiên của vật |
| `measure` | `lineup` | Khối xếp dọc theo từng vật | "Bút chì dài 6 ô" trong `steps` | Không, nếu có số |
| `number_line` | `trail` | Đá có số, Annie nhảy từng viên | `a, b, op` hoặc `start, jump` | Không |
| `timeline` | `trail` | Mỗi mốc một vật trên đường | `steps` | Vật cho mốc trừu tượng. Tuần lễ: 7 viên đá từ `data.count` |
| `food_chain` | `trail` | Cỏ, thỏ, cáo; con sau đi tới con trước | Danh từ trong `steps` | Không. Dừng ở cảnh "đi tới", không diễn cảnh ăn |
| `process_steps` (thường) | `trail` | Mỗi bước một vật, Annie làm động tác | `steps` | Vật cho động từ như "lau khô" (`things`) |
| `process_steps` (tự nhiên) | `nature` | Hạt nảy mầm trong luống cắt lớp | `steps` khớp từ khóa | Không |
| `cycle` (tự nhiên) | `nature` | Nắng, hơi nước, mây, mưa | `steps` khớp từ khóa | Không |
| `cycle` (khác) | `trail`, `loop` | Vòng đời trên đường khép kín | `steps` | Không, nếu vật có trong từ điển |
| `clock` | `hero/clock` | Đồng hồ to, kim tự quay | `hour, minute` | Không |
| `fraction` | `hero/cake` | Dao cắt bánh thành phần bằng nhau, nhấc một phần | `parts`/`denominator`, `shaded`/`numerator` | Không |
| `shapes` | `hero/shapes` | Khối hình lớn, cạnh sáng lên từng cái | Tên hình trong câu | Khối cầu và các khối 3D |
| `labeled_scene` | `hero/thing` | Vật lớn, từng bộ phận nhô ra khi được nhắc | Tên vật trong `topic` | **Vị trí bộ phận**: từng mô hình phải khai báo điểm neo |
| `phonics` | `blocks` | b, a khớp nhau, dấu huyền rơi xuống, bà hiện ra | `parts, tone, word` | Không |

`cycle` và `process_steps` vào `nature` chỉ khi **mọi** bước đều có hiệu ứng chạy được ở địa hình đó (ở ao thì có thể là con vật của ao). Lệch một bước thì về `trail`. Bản thử xếp đúng cả sáu câu: mưa, ngày và đêm, ếch (hai câu), cây, cầu vồng.

## 6. Quy tắc dự phòng

Nguyên tắc: **hình sai tệ hơn không có hình.** Không mượn fixture của chủ đề khác.

1. **Số:** đọc `data` theo mọi tên khóa, rồi `topic`, rồi `keyIdea`. Vẫn thiếu thì trả `null`.
2. **Tên vật:** `things`, rồi `topic`, rồi cả câu. Phép tính trừu tượng thì dùng táo. `labeled_scene` về cơ thể thì dùng hình bé gái.
3. **Một bước không có vật:** viên đá trống phát sáng. Quá nửa số bước như vậy thì trả `null`.
4. **`null`:** Annie bước lại gần, vừa nói vừa làm cử chỉ. Bé vẫn nghe đủ câu trả lời.
5. **Vật chưa có mô hình 3D:** tạm dùng tấm đứng `createStandee`, và đếm lại để làm mô hình. Mặt tấm này chính là tranh phẳng chủ dự án đang chê, nên không được coi là đích.
6. **Giới hạn:** đếm tối đa 20. Đường số chỉ hiện đoạn quanh phép nhảy, tối đa 12 viên.
7. **Toán lệch** (kết quả tính khác `quiz.answer`): ghi `bad_math`, chuyển câu đố sang `voice`. Không chấm điểm bằng dữ liệu mâu thuẫn.

**Phương án sai của câu đố.** Kế hoạch hiện chỉ có đáp án, chưa có phương án sai. Thứ tự lấy:

1. Vật chạm được trong cảnh (`quizOptions`).
2. `quiz.choices`.
3. Số liền kề.
4. Vật khác đang trên sân khấu.
5. Vật cùng nhóm.

Bản thử lộ ra bốn lỗi mà code thật phải chặn:

- "Cây cần gì để lớn?" → "Nước và nắng": bản thử đặt Mặt Trời làm phương án **sai**. Đáp án chứa từ hai vật trở lên thì dùng `voice`.
- Đồng hồ sinh ra số 13. Phải giới hạn 1–12.
- "Số nào lớn hơn: 2 hay 4?" phải lấy đúng hai số trong câu hỏi, không lấy số liền kề.
- `guessPicture` hiện tại không đủ cho đầu vào này: nó cố ý bỏ qua "cá", "gà", "cây" và không biết "vịt", "voi", "kiến". Cần từ điển tiếng Việt cho mọi khóa.

## 7. Nối với giọng nói và chạm

```
show_visual ─► useTalk.setPlan ─► compileStage(plan) ─► world.play(script)
focus_step(n) ───────────────────────────────────────► world.setBeat(n)
Annie nói xong (speaking → listening) ───────────────► world.openQuiz()
bé chạm vật ─► onChoice(choice) ─► quizResultMessage(label, correct) ─► sendText
```

Thêm vào `AnnieWorldHandle`:

```ts
play(script: StageScript | null): void;   // null = cất sân khấu, camera về Annie
setBeat(n: number | null): void;          // từ 1; ngoài khoảng thì kẹp lại
openQuiz(): void;
onChoice(cb: (c: StageChoice) => void): () => void;
```

**`focus_step`**
- Sân khấu **bắt buộc tự chạy được**. Trong số đo Live, câu "3 cộng 2" chỉ có một tool call và câu ếch chỉ có hai, nên `focus_step` thường thiếu.
- Dùng lại luật của `useDioramaStep`: 4 giây mỗi nhịp, `focus_step` luôn thắng.
- Khác bản cũ: không lặp lại từ đầu, mà đứng ở nhịp cuối chờ Annie nói xong.

**Câu đố**
- Mở khi Annie nói xong. `TalkScreen` đã bắt đúng chuyển trạng thái này.
- Không hiện tổng số trước khi bé trả lời.
- Sai: vật lắc nhẹ rồi lùi lại, vẫn gửi kết quả cho Annie. Sai hai lần: đáp án đúng nhún nhảy (giữ `QUIZ_HINT_AFTER = 2`).
- Đúng: khóa câu đố, gửi tin, Annie vui.
- Tách phần thân `onStageAction` thành `answerQuiz(choice)`. Phải giữ `setQuizPending(false)` và `wake()` cho chế độ rảnh tay.
- `mode: "voice"`: không có vật để chạm; Annie hỏi và tự chấm lời bé.

**Chạm vật thường**
- Chỉ có chuyển động và âm thanh tại máy, không gửi `[Bé chạm: X]`. Mỗi tin như vậy mở một lượt Gemini.

**Hình mới tới giữa chừng**
- `play()` thay hình cũ ngay. `visualCancelled` vẫn giữ hình như hiện nay.

## 8. Số phận phần còn lại

| Phần | Xử lý |
|---|---|
| `/studio` | Giữ. `server/studio.ts` gọi `getIllustrator` trực tiếp, không qua `/api/illustrate` |
| `/gallery`, `/lab/pipeline` | Giữ. Thêm lưới xem `StageScript` sau nếu cần |
| `packages/illustrator` | Giữ nguyên cho Studio |
| `packages/edukit` | Giữ thư viện OpenUI. Thêm `src/stage/` và subpath |
| `/api/illustrate` | Trong app chỉ `/talk` gọi. Xóa sau khi bản 3D ổn định; bớt một route tiêu khóa API |
| `useIllustration.ts` | Bỏ khỏi `/talk`. Chuyển `parseSSEChunk` sang file riêng trước, vì `useStudio` đang import nó |
| `VisualStage.tsx` | Kiểm tra nơi dùng còn lại trước khi xóa |
| Engine Diorama | Dùng lại `PLACE_BUILDERS`, `FX_FACTORIES`, `makeFxContext`, `sceneAt`. Không dùng `createDioramaEngine`, vì nó tạo renderer và canvas riêng |

`TalkScreen` còn import `AnnieAvatar`, `EduThemeProvider` từ gốc `@proannie/edukit`, và gốc này kéo theo OpenUI. Muốn giảm bundle thì phải tách thêm subpath cho hai thứ đó.

## 9. Chi phí và độ trễ mỗi câu

Đơn giá lấy từ `docs/benchmarks/2026-11-21-visual-benchmark.md`.

| | Hiện tại | Sau bước 1 (A + D nhỏ) | Sau bước 2 (bỏ `focus_step`) |
|---|---|---|---|
| Gemini Live | $0,0161 | ≈ $0,0164 (ước tính, thêm hai trường) | ≈ $0,0131 (ước tính) |
| Lời gọi vẽ hình | $0,0009–0,0015 | $0 | $0 |
| **Tổng** | **≈ $0,0170–0,0176** | **≈ $0,0164** | **≈ $0,0131** |
| Từ `show_visual` tới hình đầu | trung vị 0,7–1,0 s | dưới 1 ms compile + một khung hình | như bước 1 |
| Tới hình xong | trung vị 0,9–1,1 s, p90 1,9 s | hình diễn dần theo lời Annie | như bước 1 |

- **Lời gọi vẽ hình.** `summary.json` ghi $0,00145 với prompt chung 3.950 token (21/11). Prompt theo kind hiện nay đo ngày 02/12 còn khoảng 2.300–2.400 token, riêng `process_steps` 3.610; mức $0,0009 tính từ đó.
- **Lỗi.** Lời gọi vẽ hỏng 3/24 ngày 21/11, và 14/24 lỗi 429 ngày 02/12 do hết hạn mức khóa thử. Loại lỗi này biến mất khỏi `/talk`.
- **Bước 2.** Tính lại từ `live-usage.json`: bỏ phần token vào của mọi lượt con từ lượt thứ ba. Câu mưa giảm khoảng 38%, câu ếch 18%, câu ngày đêm 28%, hai câu còn lại 0%; trung bình khoảng 20%. Tài liệu benchmark cũ ghi 40–60%, cao hơn số tôi tính được.
- **Quy mô** 300.000 câu/tháng: bước 1 bớt khoảng $180–360, bước 2 bớt thêm khoảng $1.000.

**Cách làm bước 2:** so từ khóa của `steps[n]` với transcript của Annie để chuyển nhịp. Transcript có thể tới trước tiếng, nên phải trừ phần audio còn trong hàng đợi phát. Giữ `focus_step` cho tới khi đo được cách này khớp.

## 10. Rủi ro

| Rủi ro | Cách giảm |
|---|---|
| **Thiếu mô hình 3D.** Hơn 130 khóa hiện chỉ có tranh SVG. Đây là việc lớn nhất, không phải compiler | Làm trước khoảng 40 vật hay gặp. Dùng bộ đếm tấm đứng để chọn vật tiếp theo |
| Live không điền `things`, `choices` | Hai trường là tùy chọn; compiler vẫn chạy như bản thử |
| Từ điển hiểu sai từ đa nghĩa ("bà", "cam", "sao") | Ưu tiên cụm dài, đòi loại từ ("quả cam"), có test cho từng từ dễ nhầm |
| Phương án sai của câu đố thật ra cũng đúng | Quy tắc §6; ưu tiên `quiz.choices`; nghi ngờ thì dùng `voice` |
| Một cảnh gánh cả Annie lẫn sân khấu, tablet yếu | Dùng lại `createFpsWatch`; `InstancedMesh` cho vật đếm; mỗi lúc một sân khấu |
| Địa hình `space` cần nền đêm và nguồn sáng riêng, xung đột cảnh ban ngày | Camera bay lên trời, chuyển ánh sáng chung như hàm `light()` của engine cũ. Làm sau cùng |
| Máy không có WebGL | Annie SVG và giọng nói vẫn chạy, câu đố trả lời bằng lời |

## 11. Thứ tự làm

1. **Hợp đồng và compiler** (model nhỏ làm được): schema, `normalizePlanArgs`, từ điển, `compileStage`. Test trên 40 kế hoạch, mỗi kind ít nhất một ca đủ và một ca thiếu dữ liệu.
2. **Đo với Live thật:** ghi khoảng 50 `VisualPlan`, chạy qua compiler. Dưới 15% trả `null` thì giữ quyết định không làm B.
3. **Khung sân khấu trong `annieScene`:** `play`, `setBeat`, `openQuiz`, `onChoice`, camera. Làm `groups` và `nature` trước, vì phủ 3 trong 4 câu gợi ý trên màn chào; câu còn lại (cây lớn lên) cũng thuộc `nature`.
4. **Bốn sân khấu còn lại:** `trail`, `hero`, `lineup`, `blocks`.
5. **Chuyển `/talk` sang bản mới**, sau đó xóa `/api/illustrate`.
6. **Bỏ `focus_step`**, đo lại chi phí Live.

