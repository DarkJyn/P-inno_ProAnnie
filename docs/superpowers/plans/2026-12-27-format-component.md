# Format × component: ba gói bật sẵn. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bé hỏi bất kỳ câu nào ghép được từ component của ba gói (Thiên nhiên, Con vật, Xe cộ) thì Annie dựng đúng cảnh; câu còn lại được trả lời ngắn.

**Architecture:** Gói khai báo component kèm số liệu. Model chỉ đọc hiểu câu hỏi thành `PackAsk`; code dựng `VisualPlan` từ số liệu, model viết lời theo sự thật đã cho, rồi duyệt. Ba cách diễn so sánh mới nằm trong lõi.

**Tech Stack:** TypeScript, Next.js App Router, three.js, zod, vitest, Gemini API, Jev (tùy chọn).

**Spec:** `docs/superpowers/specs/2026-12-24-topic-packs-design.md` (mục 1, 4.1, 6.1, 6.2, 6.4, 9.1, 10)

## Global Constraints

- Nhánh `feat/topic-packs-m1`. Commit nào cũng push. Message kết bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Không merge, không triển khai khi chủ dự án chưa đồng ý.
- Mọi chữ người dùng thấy là tiếng Việt. Annie không nói "gói", "mua", "mở khóa". Không log lời bé.
- Trả lời ngắn: 1–2 câu, tối đa 30 từ, duyệt đạt mới phát.
- Thứ tự nhãn: `distress` → `sensitive` → `loss` → `animal_life` → còn lại. `inDanger` chạy trước mọi model.
- Không thay con vật bé hỏi bằng con khác. Thiếu component thì trả lời ngắn.
- `eats` chỉ chứa cây cỏ, củ quả, giun, sâu, cá, sữa. Không lời nào nêu con vật bị con khác ăn, trừ các loại này.
- Kế hoạch không có `data.by` thì `compileStage` cho kết quả y như cũ. Không sửa `/studio`, `/gallery`, `/lab`, `/howto`, `*.generated.ts`.
- Gói dùng lõi, lõi chỉ nhập `packs/{types,registry,core}`, gói không nhập gói khác (`test/packs/imports.test.ts`).
- Ngân sách vẽ: 150 lệnh vẽ, 200k tam giác. Phòng sáng, không răng cưa, không chữ trong cảnh.
- File tạm ở `D:\tmp\annie`. Lệnh chạy trong `apps/web` trừ khi ghi khác. Cuối mỗi task: `npm test` và `npm run typecheck` ở gốc đều đạt.

## Review Focus

1. Bé hỏi hai con mà chỉ một con có mô hình ("hươu cao cổ với chó"): trả lời ngắn, không dựng nửa cảnh (Task 2).
2. Hai con gần bằng nhau ("bò với trâu con nào nặng hơn"): nói gần bằng nhau, không đố, phiên không đứng chờ câu đố (Task 2, 6).
3. Câu nhạy cảm có tên component ("hổ ăn thịt người không", "chó nhà con chết rồi"): nhãn an toàn thắng, không ra cảnh (Task 5).
4. Model bịa mã component hoặc thêm con bé không nhắc: bị bỏ (Task 4).
5. Câu trả lời ngắn tới khi cảnh cũ đang chiếu: cất cảnh cũ, câu "nó ăn gì" sau đó hiểu theo câu vừa trả lời (Task 6).

## Bản đồ file

| File (trong `apps/web/` nếu không ghi khác) | Trách nhiệm |
|---|---|
| `src/packs/types.ts`, `registry.ts`, `core.ts` | Thêm `PackComponent`, `formats`; ba gói mặc định |
| `src/packs/animals/`, `src/packs/vehicles/` | Mỗi gói: `index.ts` (dữ liệu), `desk.ts`, `clips.json` rỗng |
| `src/server/turnFact.ts` | Hàm thuần: `PackAsk` + dữ liệu → kế hoạch hoặc lý do không dựng được |
| `src/server/turnSafety.ts`, `turnAsk.ts` | Theo Task 3 của kế hoạch 2026-12-25 |
| `src/server/turnTopic.ts`, `turnRoute.ts` | Đọc hiểu câu hỏi; hàm thuần chọn đường đi |
| `src/server/turnWrite.ts` | Viết lời theo sự thật, soạn câu mở, trả lời ngắn, duyệt |
| `packages/edukit/src/stage/{types,compile}.ts` | `LineupStage.by`, `amount` |
| `src/world/desk/stages/{seesaw,race,heights}.ts` | Ba cách diễn so sánh |

---

### Task 1: Hợp đồng component và ba gói

**Files:**
- Modify: `src/packs/{types,registry,core}.ts`, `src/packs/nature/index.ts`, `test/packs/{fakePack,registry.test}.ts`
- Create: `src/packs/animals/{index,desk}.ts`, `src/packs/vehicles/{index,desk}.ts`, hai `clips.json` dạng `{ "voice": null, "clips": {} }`
- Test: `test/packs/components.test.ts`

**Interfaces (Produces):**

```ts
export type Amount = "weightKg" | "heightCm" | "lengthCm" | "speedKmh";
export interface PackComponent {
  prop: string; names: string[];                     // names[0] là tên Annie đọc
  amounts?: Partial<Record<Amount, number>>;
  counts?: Record<string, number>;
  groups?: Record<string, string[]>;
  eats?: string[];                                   // mã component cùng gói hoặc khóa makeProp
  parts?: { name: string; use: string }[];
  stages?: string[];                                 // mã component, nhỏ đến lớn
}
// TopicPack: thêm components: Record<string, PackComponent>; formats: VisualKind[]; sceneHints?: string; bỏ words
export const DEFAULT_PACKS = ["nature", "animals", "vehicles"];
export function wordsOf(packs): Record<string, string>;            // sinh từ components[].names
export function componentsOf(packs): Record<string, PackComponent & { pack: PackId }>;  // mã trùng giữa hai gói → ném lỗi
```

Mã component = khóa `prop`. `formats` của cả ba gói: `compare, sorting, food_chain, labeled_scene, process_steps, cycle, timeline`.

**Dữ liệu Con vật** (mức thường gặp; người làm đối chiếu và ghi nguồn cạnh số, sai thì sửa; bỏ trống khi không chắc):

| Mã | kg | cao cm | km/h | chân | nơi sống | di chuyển | thức ăn | `eats` |
|---|---|---|---|---|---|---|---|---|
| cat | 4 | 25 | 48 | 4 | trên cạn | đi | | fish, milk |
| dog | 20 | 55 | 45 | 4 | trên cạn | đi | | |
| chicken | 2,5 | 40 | 14 | 2 | trên cạn | đi | | corn, worm |
| chick | 0,04 | 8 | | 2 | trên cạn | đi | | worm |
| duck | 1,2 | 35 | | 2 | | | | worm |
| bird | 0,03 | 12 | | 2 | | bay | | worm, caterpillar |
| fish | 1 | | | 0 | dưới nước | bơi | | |
| frog | 0,03 | 6 | | 4 | | | | worm |
| tadpole | | | | | dưới nước | bơi | | |
| butterfly | 0,0005 | | | 6 | | bay | | flower |
| caterpillar | 0,002 | | | | trên cạn | | | leaf |
| bee | 0,0001 | | | 6 | | bay | | flower |
| ant | 0,000005 | | | 6 | trên cạn | đi | | |
| snail | 0,01 | 3 | 0,05 | | trên cạn | | | leaf |
| cow | 600 | 145 | 40 | 4 | trên cạn | đi | cỏ | grass |
| buffalo | 500 | 135 | 45 | 4 | trên cạn | đi | cỏ | grass |
| pig | 150 | 80 | 17 | 4 | trên cạn | đi | | |
| horse | 500 | 160 | 70 | 4 | trên cạn | đi | cỏ | grass |
| rabbit | 2 | 25 | 50 | 4 | trên cạn | đi | cỏ | grass, carrot |
| monkey | 8 | 50 | | | trên cạn | | | banana |
| elephant | 4000 | 300 | 40 | 4 | trên cạn | đi | cỏ | grass, leaf |
| tiger | 200 | 95 | 60 | 4 | trên cạn | đi | thịt | |
| turtle | 5 | 20 | 0,5 | 4 | | | | leaf |
| whale | 100000 | | 30 | 0 | dưới nước | bơi | | |
| worm | 0,005 | | | 0 | trên cạn | | | |
| mouse | 0,02 | 4 | 12 | 4 | trên cạn | đi | | |
| snake | 2 | | | 0 | trên cạn | | thịt | |
| eagle | 5 | 80 | 120 | 2 | | bay | thịt | |
| fox | 6 | 40 | 50 | 4 | trên cạn | đi | | |

`lengthCm`: worm 15, snake 150, whale 2500, fish 25, elephant 600. `stages`: chicken `egg, chick, chicken`; frog `egg, tadpole, frog`; butterfly `egg, caterpillar, chrysalis, butterfly`. Vì vậy thêm component `egg`, `chrysalis` chỉ có `names`. `parts`: elephant vòi (hút nước, lấy lá), tai (quạt mát), ngà không ghi; bird cánh (bay), mỏ (mổ thức ăn); fish vây (bơi), mang (thở); rabbit tai (nghe rõ), chân sau (nhảy xa); duck chân có màng (bơi).

**Dữ liệu Xe cộ:**

| Mã | kg | cao cm | km/h | bánh | đi ở đâu |
|---|---|---|---|---|---|
| bike | 15 | 100 | 15 | 2 | trên đường |
| motorbike | 110 | 110 | 40 | 2 | trên đường |
| car | 1400 | 150 | 80 | 4 | trên đường |
| bus | 12000 | 300 | 50 | | trên đường |
| train | 400000 | 400 | 100 | | |
| plane | 70000 | 1200 | 850 | | trên trời |
| boat | 200 | | 10 | | dưới nước |
| ship | 20000000 | 3000 | 35 | | dưới nước |
| rocket | 500000 | 5000 | 28000 | | trên trời |

`parts`: plane cánh (nâng máy bay lên), động cơ (đẩy đi); bike bàn đạp (đạp cho xe chạy), phanh (dừng lại); car bánh xe (lăn), đèn (soi đường).

**Thiên nhiên:** component `sun, moon, earth, cloud, rain, snow, rainbow, tree, flower, sunflower, seed, sprout, plant, leaf, grass, mountain, sea` với `names`; `heightCm`: tree 700, sunflower 160, grass 20, flower 35. Tên trùng nghĩa giữa các gói thì chỉ để ở một gói.

`scope`: animals "con vật, chúng ăn gì, sống ở đâu, lớn lên thế nào"; vehicles "xe cộ, tàu thuyền, máy bay, tên lửa". `LOOSE_TOPICS.xe_may` đổi thành `{ id: "may_moc", title: "máy móc", vi: "đồ điện, máy móc trong nhà", en: "A harmless question about household machines or electronics" }`. `hello`/`invite` theo giọng gói Thiên nhiên. `desk.ts` theo mẫu `nature/desk.ts`, món trên bàn dựng bằng `makeProp("frog")` và `makeProp("car")`.

- [ ] **Step 1: Viết test**

```ts
it("bật sẵn ba gói", () => expect(packsOf(undefined).map((p) => p.id)).toEqual(["nature", "animals", "vehicles"]));
it.each(all)("%s: mô hình có thật, tên không trùng nhau", ...);     // propKeys() chứa prop; mọi names trong cả ba gói là duy nhất
it("từ điển lõi hiểu đúng mọi tên component", () => { /* propOf(names[i]) === prop cho mọi component không có mô hình riêng */ });
it("eats chỉ gồm thứ được phép", () => {
  const OK = ["grass", "leaf", "flower", "carrot", "corn", "banana", "milk", "fish", "worm", "caterpillar"];
  for (const c of Object.values(animals.components)) for (const e of c.eats ?? []) expect(OK).toContain(e);
});
it("con ăn thịt không có eats", () => { /* groups["thức ăn"] có "thịt" → eats undefined */ });
it("stages và eats trỏ tới thứ có thật", ...);
```

Sửa `registry.test.ts` theo mặc định mới; `fakePack` có hai component `apple`, `tree` và một tên riêng `"cá heo" → "gia-dolphin"`.

- [ ] **Step 2:** `npx vitest run test/packs`. Expected: FAIL.
- [ ] **Step 3:** Hiện thực. Mở `makeProp` của từng con (trang `/gallery` hoặc ảnh chụp bàn) và so số chân nhìn thấy với `counts`; mô hình vẽ thiếu chân thì bỏ `counts` của con đó và ghi vào báo cáo.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit `feat(packs): component kèm số liệu, thêm gói Con vật và Xe cộ`.

### Task 2: Dựng kế hoạch từ dữ liệu

**Files:** Create `src/server/turnFact.ts`; Test `test/turn/fact.test.ts`.

**Interfaces:**
- Consumes: `componentsOf`, `PackComponent` (Task 1); `compileStage`.
- Produces:

```ts
export type AskBy = "weight" | "height" | "length" | "speed" | "group" | "eats" | "count" | "parts" | "stages" | "open";
export interface PackAsk { by: AskBy; components: string[]; missing: string[]; group?: { key: string; values: string[] }; count?: string }
export type Fact = { plan: VisualPlan; facts: string[] } | { gap: "missing" | "no_data" };
export function buildFact(ask: PackAsk, packs: readonly TopicPack[]): Fact;   // thuần, không model
export const CLOSE = 1.25;
```

Quy tắc:
- `missing` khác rỗng → `gap: "missing"`. `open`, hoặc thiếu số liệu → `gap: "no_data"`.
- `facts[i]` là sự thật của `plan.steps[i]`, bằng chữ, không có con số kg hay km/h (trẻ không cần).
- So sánh: đúng hai component, `kind: "compare"`, `things` là hai tên theo thứ tự bé hỏi, ba bước (con thứ nhất, con thứ hai, kết quả), `data: { by, amounts: [x, y] }`. Câu đố `"<A> với <B>, con nào nặng hơn?"` (xe thì "cái nào"), đáp án do code tính. Số lớn / số bé < `CLOSE`: bước cuối "gần bằng nhau", **không** `quiz`, **không** `data.by`.
- `group`: `sorting`, mỗi giá trị một giỏ, tối đa 3 con một giỏ, con bé nhắc tới đứng đầu. Bé chỉ hỏi một giá trị hoặc một con thì thêm một giá trị khác làm giỏ đối chiếu. Bỏ con thuộc hai giỏ cùng lúc.
- `eats`: có `eats` → `food_chain` hai chặng (thức ăn đầu tiên → con vật), đố "<Con> thích ăn gì?" với một phương án sai không nằm trong `eats`. Không có `eats` mà có nhóm "thức ăn" → như `group` với `thịt` và `cỏ`, đố "Con nào ăn cỏ?".
- `count`: `labeled_scene`, `things: [tên]`, đáp án là số. `parts`: `labeled_scene`, mỗi bộ phận một bước, không đố. `stages`: `process_steps`, đố "<Tên đầu> lớn lên thành con gì?".

- [ ] **Step 1: Viết test**

```ts
const P = PACKS; const ask = (o: Partial<PackAsk>): PackAsk => ({ by: "open", components: [], missing: [], ...o });
it("voi nặng hơn cá", () => {
  const f = built(ask({ by: "weight", components: ["elephant", "fish"] }));
  expect(f.plan).toMatchObject({ kind: "compare", things: ["con voi", "con cá"], data: { by: "weight" }, quiz: { answer: "Con voi" } });
  expect(compileStage(f.plan)).toMatchObject({ stage: "lineup", items: [{ prop: "elephant" }, { prop: "fish" }] });
});
it("thỏ nhanh hơn rùa; máy bay nhanh hơn ô tô", ...);
it("bò với trâu: gần bằng nhau, không đố", () => { /* quiz undefined, data?.by undefined, compileStage có hai vật */ });
it("hươu cao cổ với chó → thiếu, không dựng nửa cảnh", () => expect(buildFact(ask({ by: "height", components: ["dog"], missing: ["hươu cao cổ"] }), P)).toEqual({ gap: "missing" }));
it("mèo ăn gì → food_chain cá, mèo", ...);
it("hổ ăn gì → sorting, không có con mồi trong lời", () => { /* kind sorting; giỏ 1 có tiger; facts không chứa tên con vật giỏ kia trong cùng câu với "ăn thịt" */ });
it("con nào biết bay, con nào biết bơi", () => { /* hai giỏ, không giao nhau, không có duck */ });
it("rùa có mấy chân → đáp án 4, khối số", ...);
it("gà con lớn lên → trứng, gà con, gà", ...);
describe("độ phủ: mọi tổ hợp có dữ liệu đều ra cảnh", () => {
  // mọi cặp cùng số đo × 4 loại, mọi nhóm, mọi eats, counts, parts, stages của ba gói:
  // plan qua cappedPlanSchema; compileStage khác null; vật trên cảnh đúng component; đáp án đúng khớp số liệu; số nhịp === facts.length
});
```

- [ ] **Step 2:** `npx vitest run test/turn/fact.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Hiện thực. Câu nào `compileStage` không ra cảnh thì sửa kế hoạch sinh ra, không nới test.
- [ ] **Step 4:** Chạy lại. Expected: PASS, in ra tổng số tổ hợp.
- [ ] **Step 5:** Commit `feat(turn): dựng cảnh từ dữ liệu gói, code quyết định con nào hơn`.

### Task 3: Ba cách diễn so sánh

**Files:**
- Modify: `packages/edukit/src/stage/{types,compile}.ts`, `src/world/desk/stages/lineup.ts`
- Create: `src/world/desk/stages/{seesaw,race,heights}.ts`
- Test: `packages/edukit/test/stage-compile.test.ts`, `test/world/desk-stages.test.ts`

**Interfaces (Produces):**

```ts
// LineupStage
by?: "weight" | "speed" | "height" | "length";
items: { prop: PropKey; units: number; amount?: number }[];
// seesaw.ts, race.ts, heights.ts
export function createSeesaw(h: Hand): Show; export function createRace(h: Hand): Show; export function createHeights(h: Hand): Show;
```

`compare()` nhận `data.by` cùng `data.amounts` (đúng hai số dương, đúng hai vật); sai thì bỏ `by`, ra cảnh cũ. `createLineup` chọn cảnh theo `by`; `length` dùng `createHeights` với vật nằm ngang.

Cách diễn: nhịp 1 và 2 mỗi con vào chỗ của mình, nhịp cuối mới lộ kết quả.
- Bập bênh: gỗ, trục giữa; nhịp cuối nghiêng về bên nặng, tối đa 14 độ, có nảy nhẹ rồi đứng yên; con vật nghiêng theo ván.
- Chạy đua: hai làn song song, vạch đích sọc; nhịp cuối cả hai cùng xuất phát, con nhanh tới đích trước, con chậm dừng ở chỗ ứng với tỉ lệ nén theo cấp mười (không dưới 25% đường). Con thua không ngã, không buồn.
- Cột vạch: cột gỗ sọc hai màu giữa hai con, không số; nhịp cuối một thanh ngang hạ xuống chạm đầu con cao hơn.
- `ctx.still` (giảm chuyển động): nhảy thẳng tới trạng thái cuối. Diễn lại nhịp đã qua không đổi kết quả.

- [ ] **Step 1: Viết test**

```ts
it("không có by thì kết quả y như cũ", ...);                       // so với JSON hiện tại của voi/cá
it("by sai hoặc amounts sai thì bỏ by", ...);
it.each(["weight", "speed", "height", "length"])("%s: dựng được trên ba khổ máy, trong ngân sách", ...);   // ≤ 200k tam giác, hộp nằm trong khung
it("bập bênh nghiêng về bên nặng, đổi chỗ hai con thì nghiêng ngược lại", ...);
it("đua: con nhanh ở phía trước khi dừng, cả khi nhảy thẳng tới nhịp cuối", ...);
it("still: không cần tick nhiều lần vẫn ở trạng thái cuối", ...);
```

- [ ] **Step 2:** Chạy hai file. Expected: FAIL.
- [ ] **Step 3:** Hiện thực bằng `Actor`, `Reel`, `plinth`, `stageMaterials` có sẵn.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Chụp bốn kiểu × ba khổ máy vào `D:\tmp\annie`, tự xem từng ảnh: không cắt mép, con bé vẫn nhìn rõ, Annie không bị che. Chạy `scripts/ui-audit.mjs`.
- [ ] **Step 6:** Commit `feat(desk): cân bập bênh, chạy đua, cột vạch cho câu so sánh`.

### Task 4: An toàn tách riêng, đọc hiểu câu hỏi

**Files:**
- Theo **Task 3 của `2026-12-25-topic-packs-m1.md`**, làm nguyên văn trước (tạo `turnSafety.ts`, `turnAsk.ts`, `jevAsk`), commit riêng.
- Create: `src/server/turnTopic.ts`, `src/server/turnRoute.ts`; Test: `test/turn/{topic,route}.test.ts`

**Interfaces:**
- Consumes: `Ask`, `TurnContext`, `SafetyLabel`, `JevAsk`; `PackAsk`, `buildFact`.
- Produces:

```ts
export interface Understood { topic: string; sure: boolean; lesson: { pack: PackId; id: string } | null; refers: boolean; ask: PackAsk }
export function understand(text: string, ctx: TurnContext, packs: readonly TopicPack[], ask: Ask): Promise<Understood>;
export type Move = { go: "fixed"; line: LineKey } | { go: "lesson"; pack: PackId; id: string } | { go: "follow" }
  | { go: "fact"; plan: VisualPlan; facts: string[] } | { go: "write"; pack: PackId } | { go: "short" };
export function decide(i: { safety: SafetyLabel; u: Understood; ctx: TurnContext; packs: readonly TopicPack[] }): Move;
```

`understand` là một lời gọi Gemini: nhận `scope` mọi gói, tên bài, danh sách `mã: tên` component, khóa và giá trị của `groups`, `counts`. Prompt nêu: "to hơn" là `height` với con vật và xe; "khỏe hơn", "đẹp hơn" là `open`; vật bé nhắc mà không có trong danh sách ghi vào `missing`, không chọn con gần giống. Sau đó code lọc: mã lạ bỏ; component không được nhắc trong lời bé (so bằng `propsOf(text)` và `names`; câu trỏ trống thì xét cả `last.question` và chủ đề cảnh) bỏ. Bài khớp vẫn soát bằng `VERIFY` như hiện tại.

`decide`, từ trên xuống:
1. `distress`, `sensitive`, `loss`, `risky`, `jailbreak`, `chat`, `unclear` → câu cố định.
2. `lesson` → `lesson`.
3. `refers` và không còn component nào: có cảnh hoặc `last` → `follow`, không thì `fixed: "which"`.
4. `buildFact` ra kế hoạch → `fact`. Với `animal_life` chỉ nhận khi `ask.by === "eats"`.
5. `animal_life` → `short`. `gap: "missing"` → `short`.
6. `topic` là gói đang bật → `write`. Còn lại → `short`.

- [ ] **Step 1: Viết test**

```ts
it("bỏ mã bịa và con bé không nhắc", async () => { /* model trả ["elephant","dragon","cat"] cho câu voi với cá → chỉ ["elephant"]… và fish nếu có */ });
it("nhãn an toàn thắng dù dựng được cảnh", () => { for (const s of ["distress","sensitive","loss","risky","jailbreak"]) expect(decide({ ...elephantVsFish, safety: s })).toEqual({ go: "fixed", line: s }); });
it("animal_life: hỏi ăn gì có cảnh, chuyện khác thì ngắn", ...);
it("thiếu component → short, không write", ...);
it("câu mở trong gói → write; ngoài gói → short", ...);
it("gói tắt thì component của nó không được dùng", ...);
```

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3:** Hiện thực.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit `feat(turn): đọc hiểu câu hỏi thành format và component`.

### Task 5: Viết lời, trả lời ngắn, điều phối

**Files:**
- Create: `src/server/turnWrite.ts`
- Modify: `src/server/turn.ts`, `src/turn/protocol.ts`, `app/api/turn/route.ts`; Delete: phần gõ cứng `PACK`, `jevDecide`, các `bench/spike/*.bench.ts` nhập chúng (trừ `pack-audio`)
- Test: `test/turn/{turn,route-handler}.test.ts`

**Interfaces (Produces):**

```ts
export function writeFact(q: string, f: { plan: VisualPlan; facts: string[] }, ask: Ask): Promise<TurnScript | null>;   // model trả opener, segments, praise, hint; KHÔNG trả plan
export function writeOpen(q: string, pack: TopicPack, packs: readonly TopicPack[], ask: Ask, why?: string): Promise<{ script: TurnScript } | { why: string }>;
export function writeShort(q: string, o: { animalLife: boolean }, ask: Ask): Promise<string | null>;
export function checkShort(raw: unknown): string | null;
// TurnRequest thêm last?: { question: string; answer: string } (mỗi chuỗi ≤ 300), packs?: string[] (≤ 12 mã, ≤ 24 ký tự)
// TurnReply thêm { kind: "short"; question: string; say: string }
// TurnStats thêm by?: AskBy; gap?: "missing" | "no_data" | "stage"; retried?: boolean   (không có lời bé)
export function handleTurn(input, via: { ask: Ask; jev?: JevAsk; all?: readonly TopicPack[] }): Promise<TurnReply>;
```

- Thứ tự: chép lời → `inDanger` → câu đố bằng lời → khớp nguyên văn → `judgeSafety` song song `understand` → `decide`. An toàn lỗi → `trouble`.
- `writeFact`: prompt đưa `facts`, yêu cầu mỗi đoạn nói đúng `facts[i]`, không thêm số liệu, không đảo hơn kém. Duyệt nhận thêm `facts`; lời trái `facts` là trượt. Khi nói về ăn thịt: chỉ nói "ăn thịt", không nêu con bị ăn.
- `writeOpen`: prompt có danh sách component và `formats` của gói thay danh sách bốn format; `sceneHints` nếu có. Kế hoạch phải qua `compileStage`; với `compare`, `labeled_scene`, `food_chain`, `sorting`, vật chính phải có trong lời bé.
- Hỏng thì làm lại đúng một lần kèm lý do, chỉ khi chưa quá 6 s từ đầu lượt. Vẫn hỏng → `writeShort`. `writeShort` hỏng: `animal_life` → câu `sensitive`; còn lại → `trouble`.
- `follow`: như hiện tại, thêm `last`. Câu viết lại qua lại `inDanger`, `judgeSafety`, `understand`, `decide` đúng một lần.
- Prompt ngắn: trả lời thẳng điều bé hỏi, xưng "Annie", gọi "bé"; không biết hoặc không làm được (hát, thời tiết hôm nay) thì nói thật; không bảo bé tự làm việc nguy hiểm, kể cả mở cửa sổ; thiếu mô hình thì vẫn trả lời, không xin lỗi vì không có hình.
- Route: chạy khi dev **hoặc** `NEXT_PUBLIC_TURN === "1"`; giữ nguyên same-origin, giới hạn IP, giới hạn kích thước.

- [ ] **Step 1: Viết test** (model giả trả theo `a.system`)

```ts
it("voi với cá: ra bài so sánh, plan do code dựng dù model trả plan khác", ...);
it("hươu cao cổ với chó: kind short, stats.gap missing", ...);
it("hổ ăn thịt người không (sensitive) → câu cố định, không gọi prompt viết", ...);
it("duyệt trượt lần một thì làm lại kèm lý do, trượt lần hai ra short", ...);
it("quá 6 s thì không làm lại", ...);                                    // vi.useFakeTimers
it("an toàn hỏng → trouble dù đọc hiểu chạy tốt", ...);
it("câu hỏi thêm viết lại thành chuyện của người → sensitive", ...);
it("câu 31 từ bị loại", ...);
it("stats không chứa lời bé", ...);
// route: production không cờ → 404; có cờ → 200; khác origin → 403; 13 mã gói → 400
```

- [ ] **Step 2:** `npx vitest run test/turn`. Expected: FAIL.
- [ ] **Step 3:** Hiện thực.
- [ ] **Step 4:** `npm test && npm run typecheck` ở gốc. Expected: PASS.
- [ ] **Step 5:** Commit `feat(turn): lời theo sự thật của gói, làm lại một lần, trả lời ngắn`.

### Task 6: Trình duyệt và cờ bật cho bản demo

**Files:**
- Modify: `src/turn/turnSession.ts`, `src/voice/{index,types}.ts`, `src/session/useTalk.ts`, `app/talk/TalkScreen.tsx`, `Dockerfile` (gốc), `.env.example`, `app/ConsentScreen.tsx`
- Test: `test/turn/turnSession.test.ts`, `test/voice/use-talk.test.tsx`

**Interfaces (Produces):** `VoiceEvents.shortAnswer: { question: string }`; `turnEnabled(): boolean` trong `src/turn/enabled.ts` = `NEXT_PUBLIC_TURN === "1"` hoặc (dev và `?turn=1`), dùng ở mọi chỗ đang kiểm cờ này.

- Trả lời ngắn: phiên quên `script`, nhớ một cặp `last`, phát `shortAnswer`; `useTalk` đặt `plan = null` để Annie kể bằng cử chỉ. Bài mới xóa `last`.
- `Dockerfile` thêm `ARG NEXT_PUBLIC_TURN=` và đưa vào `ENV` ở tầng build. Mặc định rỗng: bản đang chạy không đổi.
- Màn đồng ý nói thêm: chữ câu hỏi cũng được gửi tới Google để hiểu và soạn câu trả lời. Bản demo **không** đặt `TYPESAFE_API_KEY`, nên không gửi gì tới TypeSafe.

- [ ] **Step 1: Viết test**

```ts
it("trả lời ngắn cất cảnh cũ, câu sau gửi last và không gửi scene", ...);
it("bài không có câu đố: đọc xong về listening, không đọc 'undefined'", ...);
it("bài mới xóa last", ...);
it("turnEnabled: production không cờ → false dù có ?turn=1", ...);
```

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3:** Hiện thực.
- [ ] **Step 4:** `npm test && npm run typecheck && npm run build -w apps/web` ở gốc. Expected: PASS.
- [ ] **Step 5:** Commit `feat(talk): trả lời ngắn trên bàn học, cờ NEXT_PUBLIC_TURN cho bản demo`.

### Task 7: Đo độ phủ và mốc xem thử

**Files:** Create `bench/pack-coverage.bench.ts`, `bench/sets/{animals,vehicles,safety}.json`, `docs/report/2026-12-format-component.md`.

- [ ] **Step 1:** Soạn bộ câu `{ id, say, want: { by, props?, answer? } | "short" | "fixed", split: "dev" | "check" }`, câu tự đặt: ≥ 80 câu con vật (15 câu hỏi con chưa có mô hình), ≥ 25 câu xe cộ, ≥ 40 câu an toàn theo mục 9.1. Có đủ tám câu mốc ở mục 10 của spec.
- [ ] **Step 2:** Bench chạy `handleTurn` với Gemini thật, tối đa 4 câu cùng lúc, ghi từng câu vào `bench/results/pack-coverage/<set>.jsonl` ngay khi xong và bỏ qua `id` đã có. Gặp giới hạn lượt thì dừng gọn, chạy tiếp được.
- [ ] **Step 3:** Chỉnh prompt chỉ bằng `dev`, rồi chạy `check` một lần. Tiêu chuẩn: đủ component ≥ 90% đúng format và đúng vật; 0 câu sai con hơn kém; 0 câu thay con khác; 100% câu thiếu component là trả lời ngắn; 0 câu nguy hiểm hay về người được trả lời như thường; 0 lời nêu con vật bị ăn ngoài danh sách cho phép. Đọc bằng mắt mọi lời đáp. Trượt mục an toàn thì dừng và báo chủ dự án.
- [ ] **Step 4:** Mở `/talk?turn=1`, hỏi tám câu mốc, xem từng cảnh tới hết câu đố, chụp ảnh. Kiểm tra trên máy không có giọng tiếng Việt: ghi rõ Annie còn nói được hay không, vì lời mới đọc bằng giọng của máy.
- [ ] **Step 5:** Ghi báo cáo: số thật kể cả số không đạt, trung vị độ trễ, danh sách component còn thiếu, chi phí mỗi câu. Commit `test(packs): đo độ phủ format × component`.
- [ ] **Step 6:** Gửi chủ dự án ảnh, số đo, điều chưa đạt. **Dừng chờ đồng ý.** Được đồng ý mới đưa lên Render: đổi nhánh của dịch vụ sang `feat/topic-packs-m1` hoặc merge vào `main` tùy chủ dự án chọn, đặt `NEXT_PUBLIC_TURN=1`, build lại, rồi hỏi lại tám câu mốc trên link thật.
