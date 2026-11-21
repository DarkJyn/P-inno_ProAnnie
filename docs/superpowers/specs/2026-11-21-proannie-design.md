# ProAnnie — Thiết kế hệ thống (v1)

Ngày: 2026-11-21 · Trạng thái: đã chốt hướng với chủ dự án; tự động triển khai, **mọi thay đổi spec phải hỏi lại chủ dự án**.

## 1. Mục đích & lý do
AI/agent hiện trả lời bằng khối chữ khô khan — không hợp với trẻ nhỏ. ProAnnie biến câu trả lời thành **lời nói + hình minh họa động, tương tác**, để trẻ mầm non/tiểu học nghe là hiểu, nhìn là thấy, chạm là thử.

Sản phẩm gồm 2 lớp (hướng "C" đã chốt):
1. **EduKit** — module/SDK sinh hình minh họa giáo dục (giống OpenUI nhưng chuyên giáo dục trẻ em), dùng độc lập được trong app khác.
2. **App mẫu cho trẻ** — trò chuyện bằng giọng nói (Gemini Live) + màn hình minh họa do EduKit vẽ.

## 2. Mục tiêu / Không mục tiêu / Phản mục tiêu
**Mục tiêu v1**
- Luồng end-to-end: trẻ nói → Annie trả lời bằng giọng → hình minh họa hiện dần trong lúc nói → câu đố nhỏ để trẻ thử.
- Độ tuổi 5–6 tuổi đến lớp 2. Tiếng Việt.
- Chủ đề: Toán (số trong 100, cộng/trừ, hình khối, xem giờ); Tự nhiên quanh bé (động vật, thực vật, thời tiết & nước, cơ thể, ngày–đêm); ~20 câu hỏi "vì sao" phổ biến.
- Độ trễ: giọng Annie bắt đầu ≤ ~2 s sau khi trẻ bấm gửi (đo thật 2026-11-21: ~1.7 s); khung hình đầu tiên ≤ ~2 s.
- Hội thoại **theo lượt** (đổi 2026-11-21 theo yêu cầu chủ dự án): trẻ bấm mic để nói; nói xong im ~1 s thì tự gửi (vẫn bấm để gửi sớm được). Tiếng ồn / tiếng vọng khi Annie nói không được làm ngắt lượt của Annie.
- EduKit chạy độc lập (không cần voice): text/plan vào → hình ra.

**Không mục tiêu v1**: học vần/tập viết (chấm phát âm, nét chữ); tài khoản/đa người dùng; lớp 3–5; app mobile native; đa ngôn ngữ.

**Phản mục tiêu** (dù chạy được vẫn là thất bại):
- Màn hình nhiều chữ — trẻ 5 tuổi chưa đọc được. Hình phải tự nói lên ý.
- Nội dung sai kiến thức hoặc không phù hợp trẻ em.
- Lưu ghi âm giọng trẻ.
- Trẻ phải chờ trong im lặng mà không có phản hồi (luôn có trạng thái "Annie đang nghe/nghĩ").

## 3. Ràng buộc
- Voice: **Gemini Live API** (chủ dự án chốt) — tận dụng tối đa: native audio vi-VN, lượt thủ công (VAD tự động TẮT; client gửi activityStart/activityEnd), input/output transcription, function calling (ưu tiên non-blocking nếu model hỗ trợ), kết nối trực tiếp từ trình duyệt bằng **ephemeral token** (không proxy audio qua server).
- Visual: OpenUI Lang (`@openuidev/react-lang` 1.1.x, MIT) + bộ component riêng EduKit, bọc trong lớp adapter để có thể thay sau.
- Pháp lý: Luật BVDLCN 91/2025 + NĐ 356/2025; không lưu audio; màn hình đồng ý của phụ huynh trước lần dùng đầu (v1: màn hình xác nhận đơn giản, cần luật sư rà soát sau). Lưu ý: audio đi qua Google — ghi trong màn hình đồng ý.
- Toolchain: Node 22, npm workspaces, TypeScript, React 19, Next.js 16.
- Chưa có `GEMINI_API_KEY` trong môi trường → mọi phần phải có **chế độ mock** chạy được không cần key.

## 4. Các phương án đã cân nhắc
| | Mô tả | Lý do chọn/không |
|---|---|---|
| A | Một LLM, chuỗi tuần tự ASR→LLM→TTS, xuất trộn lời + hình | Trễ 2–3 s, lời và hình dính nhau → không tách được SDK |
| B | Gemini Live làm tất cả, function call trả nguyên hình | Trễ thấp nhưng hình không stream dần, khó kiểm soát nội dung hình |
| **C (chọn)** | Tách "người nói" và "người vẽ" chạy song song | EduKit thành SDK độc lập; voice thay được; hình vẽ dần khi đang nói |

Biến thể C đã chốt: **người nói = Gemini Live**, **người vẽ = Illustrator (Gemini Flash dạng text, stream OpenUI Lang)**.

## 5. Kiến trúc

```
Trình duyệt (apps/web)                                         Server (apps/web route handlers)
┌───────────────────────────────────────────────┐            ┌───────────────────────────────┐
│ Mic (AudioWorklet 16 kHz PCM) ──WebSocket──────┼──────────► │ Gemini Live (Google)          │
│ Loa  (24 kHz PCM playback) ◄───────────────────┼─────────── │  - nghe, nói (theo lượt)      │
│                                                │            │  - transcription in/out       │
│ LiveSession ── toolCall show_visual(plan) ─┐   │            │  - tool: show_visual, focus_step│
│             ── toolCall focus_step(n) ──┐  │   │            └───────────────────────────────┘
│                                         │  ▼   │  POST /api/illustrate (SSE)
│ VisualStage ◄── OpenUI Lang stream ─────┼──────┼──────────► Illustrator: plan → Gemini Flash
│  <Renderer library={edukit}>            │      │            (system prompt sinh từ EduKit)
│  highlight step n ◄─────────────────────┘      │            → stream OpenUI Lang, kiểm tra hợp lệ
│ Quiz tương tác → onAction → gửi kết quả        │  GET /api/live-token → ephemeral token
│   ngược vào LiveSession (text) để Annie khen   │
└───────────────────────────────────────────────┘
```

### 5.1 Luồng một lượt (tối ưu độ trễ)
1. Trẻ bấm mic → `activityStart`, mic gửi audio; trẻ im lặng ~1 s sau khi đã nói (phát hiện ở client), hoặc bấm lần nữa, hoặc sau 20 s → `activityEnd`; bấm mà không nói gì → tự kết thúc sau 8 s. Ngoài lượt của trẻ, mic không gửi gì.
2. Live **gọi ngay** `show_visual(plan)` ở đầu lượt (system prompt yêu cầu gọi trước khi nói dài), đồng thời bắt đầu nói câu mở đầu ngắn. Nếu model hỗ trợ `NON_BLOCKING`, Live không chờ kết quả tool.
3. Client nhận toolCall → gọi `/api/illustrate` với `plan` → stream OpenUI Lang → Renderer vẽ dần (khung trước, chi tiết sau). Client trả `toolResponse` ngay `{ok:true}` (không chờ vẽ xong).
4. Trong lúc giải thích từng bước, Live gọi `focus_step(n)` → hình phóng to/nhấp nháy bước n (đồng bộ lời ↔ hình).
5. Cuối lượt, câu đố (component Quiz) hiện; trẻ chạm hoặc nói đáp án. Kết quả chạm → gửi vào Live dạng text `[Bé chọn: X — đúng/sai]` → Annie khen/gợi ý.
6. Trẻ muốn nói khi Annie đang nói → bấm mic (hoặc chạm Annie): dừng phát audio ngay, giữ hình hiện tại, mở lượt của trẻ. Không có ngắt lời tự động bằng giọng.

### 5.2 Hợp đồng giữa các phần (bất biến — đổi phải hỏi chủ dự án)

**VisualPlan** (tham số của `show_visual`, định nghĩa tại `packages/contracts`):
```ts
type VisualKind =
  | "counting" | "number_line" | "part_whole" | "equal_groups" | "fraction"
  | "process_steps" | "cycle" | "labeled_scene" | "compare" | "timeline"
  | "clock" | "shapes";
interface VisualPlan {
  topic: string;            // "Vì sao trời mưa?"
  ageBand: "5-6" | "lop1" | "lop2";
  kind: VisualKind;         // dạng hình chính
  keyIdea: string;          // 1 câu ý chính, ngôn ngữ trẻ em
  steps?: string[];         // 2–5 bước nếu là quá trình/giải thích
  data?: Record<string, unknown>; // số liệu gợi ý: {a:3,b:2,op:"+"}...
  quiz?: { question: string; kind: "choose" | "count" | "order" | "match"; answer: string };
}
```
**focus_step**: `{ step: number }` (bắt đầu từ 1).

**Illustrator API**: `POST /api/illustrate` body `{ plan: VisualPlan }` → `text/event-stream`, mỗi event `data: {"delta": "<chunk OpenUI Lang>"}`, kết thúc `data: {"done": true}`; lỗi `data: {"error": "..."}`. Có `?mock=1` hoặc khi thiếu key → phát stream mẫu theo `kind`.

**Live token API**: `GET /api/live-token` → `{ token, model, expiresAt }`; thiếu key → `{ mock: true }` và client dùng MockLiveSession (giả lập lượt hội thoại bằng ô nhập text + TTS trình duyệt).

**EduKit library**: `packages/edukit` export `edukitLibrary` (createLibrary), `edukitPrompt()` (system prompt cho Illustrator), từng component, và `EduThemeProvider`. Mỗi component phải: props bằng Zod, mô tả ngắn cho prompt, có hoạt ảnh xuất hiện, hỗ trợ prop/ctx `focusStep`, chữ tối thiểu, chạm được (vùng chạm ≥ 64px), không phụ thuộc mạng (hình bằng SVG/emoji, không tải ảnh ngoài).

**Theme tokens** (CSS variables, `packages/edukit/src/theme/tokens.css`): `--ek-color-*`, `--ek-font-*`, `--ek-radius-*`, `--ek-space-*`, `--ek-shadow-*`, `--ek-motion-*`. Component chỉ dùng biến, không hard-code màu.

### 5.3 Danh sách component EduKit v1
| Component | Dùng cho | Tương tác |
|---|---|---|
| `Scene` (root) | khung chứa, tiêu đề hình (biểu tượng + ≤ 6 từ) | — |
| `CountingObjects` | đếm, gộp/tách, nhiều/ít | chạm từng vật để đếm, có tiếng/số hiện |
| `NumberLine` | cộng trừ, thứ tự | ếch nhảy từng bước |
| `PartWhole` | toán đố, cấu tạo số | — |
| `EqualGroups` | nhân/chia (lớp 2) | — |
| `FractionBar` | một nửa, một phần tư | — |
| `ProcessSteps` | hạt→cây, thí nghiệm | bước sáng dần theo focusStep |
| `Cycle` | vòng tuần hoàn nước, vòng đời | mũi tên chạy vòng |
| `LabeledScene` | cơ thể, cây, con vật | chạm nhãn để nghe tên |
| `Compare` | to/nhỏ, chìm/nổi, nhiều/ít | — |
| `Timeline` | ngày trong tuần, mùa, lớn lên | — |
| `ClockFace` | xem giờ đúng/rưỡi | kéo kim (lớp 1–2) |
| `ShapeSet` | hình phẳng, khối | chạm để chọn |
| `Quiz` | câu đố cuối lượt (choose/count/order/match) | chạm đáp án → action `@ToAssistant` |
| `Picture` | biểu tượng/emoji/SVG nội bộ theo khoá (`"apple"`, `"cloud"`, `"frog"`...) | — |

Thư viện hình: bộ SVG/emoji nội bộ có khoá ổn định (≥ 60 khoá cho chủ đề v1), không dùng ảnh mạng.

## 6. Cấu trúc repo
```
package.json (npm workspaces)
packages/contracts   # VisualPlan, sự kiện, hằng số — chia sẻ
packages/edukit      # component + theme + library + prompt + gallery fixtures
packages/illustrator # plan → prompt → Gemini Flash stream → kiểm tra; mock stream
apps/web             # Next.js: UI trẻ em, LiveSession, VisualStage, API routes
docs/                # research, spec, plan, design system
```

## 7. Kiểm thử & đánh giá
- Unit: schema contracts, illustrator (mock LLM) sinh OpenUI Lang parse hợp lệ cho cả 12 `kind`, parser không vỡ khi stream cắt giữa chừng.
- Gallery `/gallery`: hiển thị mọi component với fixture → duyệt bằng mắt (ảnh chụp).
- Bộ đánh giá nội dung: 20 câu hỏi "vì sao" + 20 bài toán → plan → hình; tiêu chí: parse hợp lệ, đúng kiến thức, ≤ 6 từ/nhãn.
- E2E mock: chạy app không cần key, đi hết một lượt (hỏi → hình → quiz → khen).

## 8. Để người triển khai quyết định
Tên model Gemini cụ thể (cấu hình qua env `GEMINI_LIVE_MODEL`, `GEMINI_ILLUSTRATOR_MODEL`, xác minh tên model hiện hành trong docs), giọng Live (chọn giọng ấm, vui), chi tiết hoạt ảnh, cách vẽ SVG.

## 9. Quyết định do Claude đưa ra (chủ dự án có thể sửa)
- Dựng trên OpenUI Lang thay vì tự viết DSL.
- Illustrator dùng một model text nhanh (Gemini Flash) riêng, không để Live tự sinh OpenUI Lang (Live có thể chọn hình qua plan, nhưng stream mã hình bằng model text ổn định hơn).
- Client kết nối thẳng Gemini Live bằng ephemeral token để bỏ một chặng mạng.
- npm workspaces (máy chưa có pnpm).
- Tên nhân vật trợ lý: "Annie".
