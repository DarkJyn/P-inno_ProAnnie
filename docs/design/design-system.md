# ProAnnie — Design system (W1)

Ngày: 2026-11-21 · Nguồn quyết định: skill `ui-ux-pro-max` (`--design-system "kids education app playful friendly"`, domain `typography`, `google-fonts`, `color`, `ux`) + sub-skill `design-system` (kiến trúc token 3 lớp), `brand` (giọng thương hiệu), `design`/`ui-styling` (nhân vật, quy tắc style/responsive). Kết quả skill được điều chỉnh cho bối cảnh: trẻ 5–8 tuổi Việt Nam, app giọng nói, chưa biết đọc nhiều.

Mã nguồn:
- `packages/edukit/src/theme/tokens.css`: toàn bộ biến `--ek-*`
- `packages/edukit/src/theme/fonts.css`: `@font-face` tự host
- `packages/edukit/src/theme/index.ts`: `EduThemeProvider`, `annieStates`, `AnnieState`
- `packages/edukit/src/assets/annie/AnnieAvatar.tsx` + `annie.css`: nhân vật Annie
- `apps/web/public/fonts/*.woff2` + giấy phép OFL

---

## 1. Hướng phong cách

**Style: "Soft clay"** (Claymorphism nhẹ). Skill xếp style này là *Best for: educational apps, children's apps*. Đặc trưng: khối bo tròn to, viền đậm màu mực (3–4px), bóng "đất nặn" hai lớp, màu tươi trên nền kem ấm. Hợp với trẻ 5–8 tuổi vì nhìn giống đồ chơi và cho thấy rõ cái gì bấm được. Hai điều chỉnh so với gợi ý gốc của skill:
- **Nền kem ấm `#FFF8EC`** thay cho xanh lạnh `#EFF6FF`. Nền kem dịu mắt khi trẻ nhìn lâu, và các màu phân loại (đỏ/xanh/vàng) nổi hơn trên đó.
- Bóng tô theo màu mực navy (`rgb(31 42 68 / …)`), không dùng đen thuần, để giữ cảm giác mềm.

Skill cảnh báo tránh *"muted colors + low energy"* nên bảng màu giữ độ bão hoà cao. Riêng chữ thì luôn dùng màu mực đậm để đọc rõ.

**Giọng thương hiệu (brand voice)**: Annie là "chị Annie" ấm áp, vui và kiên nhẫn.

| Nét | Làm | Không làm |
|---|---|---|
| Ấm áp | "Bé hỏi hay quá!" | "Câu hỏi hợp lệ." |
| Ngắn gọn | 1 câu ≤ 12 từ, nhãn ≤ 6 từ | đoạn văn dài |
| Khen cụ thể | "Bé đếm đúng 5 quả táo rồi!" | "Giỏi." chung chung |
| Kiên nhẫn | "Mình thử lại nhé!" | "Sai rồi." |

## 2. Màu (token `--ek-color-*`)

| Token | Giá trị | Vai trò | Tương phản đã kiểm |
|---|---|---|---|
| `bg` | `#FFF8EC` kem | nền app | ink 13.5:1 |
| `bg-sunk` | `#FFF1D6` | vùng lõm (dock, khay) | ink-soft 6.6:1 |
| `surface` | `#FFFFFF` | thẻ, sân khấu hình | ink 14.3:1 |
| `ink` | `#1F2A44` navy | chữ chính, viền nét vẽ | — |
| `ink-soft` | `#4A5578` | chữ phụ | bg 6.95:1, surface 7.3:1 |
| `primary` (+`-strong`,`-soft`,`on-primary`) | `#2F5BEA` xanh học tập | nút mic, hành động chính | trắng/primary 5.5:1 |
| `secondary` (+…) | `#FFC93C` vàng chơi | nhấn, sao, phần thưởng | ink/secondary 9.3:1 |
| `accent` (+…) | `#FF8FB1` hồng | má Annie, nhấn vui | ink/accent 6.7:1 |
| `success` (+`-soft`, `on-success`) | `#15803D` | đáp án đúng | trắng 5.0:1 |
| `warning` (+…) | `#F59E0B` | gợi ý "thử lại" | ink 6.6:1 |
| `danger` (+…) | `#D92D20` | lỗi (mic bị chặn) | trắng 4.8:1 |
| `focus` | `#8B3DFF` tím | vòng focus bàn phím | bg 4.7:1 (cần ≥ 3:1) |
| `cat-1..8` | coral `#FF6B6B`, cam `#FFA94D`, vàng `#FFD43B`, lá `#69DB7C`, bạc hà `#38D9A9`, trời `#4DABF7`, tím `#9775FA`, hồng `#F783AC` | tô vật thể, nhóm, bước | **chỉ dùng tô nền + viền ink, không làm màu chữ** |

Quy tắc:
- Đúng/sai **không chỉ phân biệt bằng màu**. Luôn kèm biểu tượng (✓ / ↻) và hoạt ảnh (nảy / lắc nhẹ).
- Nhóm/bước dùng `cat-1..8` theo thứ tự. Số lượng do chính hình thể hiện, màu chỉ để tách nhóm.
- Component không dùng `--ek-p-*` (lớp primitive) và không hard-code hex. Chỉ dùng token semantic/component, có thể kèm fallback `var(--ek-color-primary, #2F5BEA)`.

## 3. Chữ

- **Display: Baloo 2** (biến thiên 400–800). Skill gợi ý cặp "Kids/Education" là Baloo 2 + Comic Neue. Baloo 2 nét tròn, dày, thân thiện, và có subset `vietnamese`.
- **Body: Nunito** (biến thiên 200–1000). **Đổi Comic Neue sang Nunito** vì Comic Neue không có subset tiếng Việt (dấu chồng sẽ rơi về phông hệ thống, lệch nét). Nunito có trong 2 cặp kid-friendly khác mà skill gợi ý (Fredoka+Nunito, Claymorphism Nunito), nét tròn và đọc rõ ở cỡ lớn.
- Cả hai dùng giấy phép **SIL OFL 1.1**, lấy từ `@fontsource-variable/*@5.3.0`, tự host 3 subset latin / latin-ext / vietnamese, tách bằng `unicode-range`. Tổng ~158 KB, trình duyệt chỉ tải subset cần dùng.
- **Đã kiểm glyph** bằng fontTools: cả hai phủ đủ `ẫ ậ ữ ợ ỷ đ Đ ă â ê ô ơ ư`, toàn bộ nguyên âm có dấu, và a–z/A–Z/0–9. Kết quả: thiếu 0 glyph.

| Token | Giá trị | Dùng |
|---|---|---|
| `--ek-font-size-xs` | 14px | chú thích cho phụ huynh, **không dùng cho trẻ** |
| `-sm` | 16px | thân bài màn phụ huynh |
| `-md` | 20px | chữ mặc định trong `.ek-root`, nhãn hình |
| `-lg` | 24px | lựa chọn quiz, nhãn to |
| `-xl` | 32px | tiêu đề Scene |
| `-2xl` | 44px | con số trong hình |
| `-3xl` | 60px | số lớn / khen thưởng |

`--ek-line-height-body: 1.5` (dấu chồng tiếng Việt cần ≥ 1.4), `--ek-line-height-tight: 1.15` cho tiêu đề. Độ đậm: `--ek-font-weight-regular 500`, `-bold 700`, `-black 800`.

### Quy tắc chữ cho trẻ
1. **Nhãn ≤ 6 từ**, tiêu đề Scene = biểu tượng + ≤ 6 từ. Câu hỏi quiz ≤ 10 từ, và Annie luôn đọc to câu hỏi.
2. **Biểu tượng đi trước chữ.** Mọi nút cho trẻ phải hiểu được khi chỉ nhìn biểu tượng. Chữ là phụ (cho phụ huynh, và làm nhãn cho trình đọc màn hình).
3. Không viết HOA toàn bộ (dấu tiếng Việt khó đọc), không in nghiêng, không chữ chạy.
4. Chữ trẻ đọc dùng tối thiểu `--ek-font-size-md` (20px), màu `ink` hoặc `ink-soft`, không bao giờ đặt trên `cat-*`.
5. Số dùng Baloo 2 cỡ `2xl`/`3xl` (chữ số tròn, dễ đếm).

## 4. Hình khối, khoảng cách, bóng, chuyển động

- Bo góc: `--ek-radius-sm 10px` (chip), `-md 16px` (nút, ô), `-lg 28px` (thẻ, sân khấu), `-pill 999px`.
- Khoảng cách: `--ek-space-1..8` = 4, 8, 12, 16, 24, 32, 48, 64px. Chọn mật độ "rộng rãi" (density 2/10).
- Bóng: `--ek-shadow-sm` (chip), `-md` (thẻ), `-pop` (nút chính, phần tử đang focus-step). `--ek-focus-ring` gồm vòng trắng 4px rồi vòng tím 4px.
- Chuyển động: `--ek-motion-fast 150ms` (phản hồi nhấn), `-base 260ms` (vào/ra), `-slow 450ms` (nhấn mạnh); `--ek-motion-ease-bounce` cho thứ vui (xuất hiện, đúng), `-ease-out` cho thứ chức năng. Mỗi màn hình tối đa 1–2 phần tử chuyển động liên tục (Annie + phần tử đang focus).
- **Reduced motion**: dưới `prefers-reduced-motion: reduce`, mọi `--ek-motion-*` về `0.01ms` và `ease-bounce` thành `linear`. Annie dừng mọi vòng lặp nhưng vẫn phân biệt được trạng thái nhờ tư thế tĩnh. Component có hoạt ảnh lặp phải tự tắt trong media query này.

### Token lớp component
| Token | Giá trị | Ý nghĩa |
|---|---|---|
| `--ek-touch-min` | 64px | **vùng chạm tối thiểu cho trẻ** (lớn hơn 44/48 của iOS/Android vì ngón tay nhỏ, thao tác chưa chính xác) |
| `--ek-touch-gap` | 12px | khoảng cách tối thiểu giữa 2 vùng chạm |
| `--ek-mic-size` | 112px | nút mic chính (phone: 96px) |
| `--ek-annie-*` | skin, skin-shade, hair, shirt, clip, cheek, line, glow-listen, glow-think | màu nhân vật |

## 5. Nhân vật Annie

Annie là nhân vật gốc: bé gái mặt tròn, tóc bob nâu sẫm với hai búi nhỏ, kẹp tóc ngôi sao vàng, áo xanh `primary` có ngôi sao. Nhân vật vẽ bằng SVG inline (viewBox 200×200), viền mực 4px đồng bộ style clay, không tải tài nguyên mạng.

`<AnnieAvatar state size={160} />` có `role="img"`, `aria-label` và `<title>` tiếng Việt, `data-state` để test/QA.

| state | aria-label | Tư thế tĩnh | Hoạt ảnh |
|---|---|---|---|
| `idle` | Annie đang chờ bé | mắt mở, cười nhẹ, quầng xanh nhạt | thở nhẹ + chớp mắt |
| `listening` | Annie đang nghe bé nói | mắt to, miệng mím cười, 3 vòng sóng âm bên phải, quầng xanh lá | nghiêng đầu về phía bé, sóng âm lan ra |
| `thinking` | Annie đang suy nghĩ | mắt liếc lên, bong bóng "…", quầng hồng | lắc lư chậm, 3 chấm nảy |
| `speaking` | Annie đang nói | miệng mở tròn | miệng mấp máy + gật nhẹ |
| `happy` | Annie đang rất vui | mắt cười ^ ^, miệng cười to, 3 ngôi sao, quầng vàng | nhún nhảy + sao lấp lánh |

Ánh xạ từ `VoiceState` (W4) sang AnnieState: `idle→idle`, `connecting→thinking`, `listening→listening`, `thinking→thinking`, `speaking→speaking`, `error→idle` (kèm thẻ lỗi thân thiện). `happy` dùng ~2 s sau khi trẻ trả lời quiz đúng.

## 6. Tương tác & khả năng tiếp cận
- Vùng chạm ≥ `--ek-touch-min` (64px), cách nhau ≥ 12px. Nút mic 112px.
- Không có thao tác nào chỉ dựa vào hover. Nhấn có phản hồi trong ≤ `--ek-motion-fast`: nút lún xuống (bóng `pop` thành `sm`, `translateY(4px)`).
- Mọi nút chỉ có biểu tượng phải có `aria-label` tiếng Việt. Focus hiện rõ bằng `--ek-focus-ring`.
- Luôn có trạng thái phản hồi: trẻ không bao giờ phải chờ trong im lặng. Annie đổi state và nút mic đổi dạng ngay khi có sự kiện.
- Thông báo lỗi (mic bị chặn, mất mạng) dùng 1 biểu tượng + ≤ 6 từ + Annie nói lời giải thích. Phần chi tiết cho phụ huynh đặt sau nút "ⓘ".

## 7. Đặc tả layout (W5 triển khai)

Breakpoint (mobile-first trong CSS, nhưng **tablet ngang là thiết kế chính**):

| Tên | Điều kiện | Ghi chú |
|---|---|---|
| `phone` | `< 600px` (dọc) | phụ |
| `tablet-portrait` | `600–899px` | dùng layout phone, phóng to |
| `tablet-landscape` (chính) | `≥ 900px` **và** `orientation: landscape` | 1024×768, 1180×820, 1366×1024 |

Chung: `html, body { height: 100% }`, khung app `height: 100dvh; overflow: hidden` (không cuộn ngang, sân khấu tự co). `padding: max(var(--ek-space-4), env(safe-area-inset-*))`. Bọc tất cả trong `<EduThemeProvider>`.

### 7.1 Màn hình trò chuyện — tablet ngang
```
grid-template-columns: 300px 1fr;   gap: var(--ek-space-5)
grid-template-rows:    64px 1fr 136px
areas: "top   top"
       "annie stage"
       "dock  dock"
```
- `top` (64px): trái là nút ⌂/Gallery (64×64, icon-only, aria-label); phải là chip trạng thái chế độ (`Thử nghiệm` khi mock) và nút ⓘ phụ huynh.
- `annie`: cột dọc, căn giữa. `<AnnieAvatar size={220}>`, dưới là chip trạng thái (icon + ≤ 3 từ: "Đang nghe…", "Đang nghĩ…", "Đang nói…"), dưới nữa là bong bóng phụ đề lời Annie gần nhất (`font-size-md`, tối đa 3 dòng, `line-clamp: 3`, nền `surface`, `radius-lg`). Phụ đề chỉ để phụ huynh đọc kèm, có thể ẩn.
- `stage`: thẻ `surface`, `radius-lg`, `shadow-md`, `padding: var(--ek-space-5)`, `overflow: hidden`, chứa `<Renderer>` (Scene). **Vùng quiz** là phần cuối Scene: giữ `min-height: 180px` ở đáy stage cho Quiz (các lựa chọn ≥ 96×96, ≥ 2 cột). Khi chưa có hình, hiện placeholder (Annie nhỏ + "Bé hỏi Annie nhé!" + 3 thẻ gợi ý câu hỏi dạng icon, chạm vào là hỏi).
- `dock` (136px, nền `bg-sunk`, `radius-lg` ở trên): nút mic `--ek-mic-size` (112px) ở giữa. **Chế độ mock**: ô nhập chữ nằm bên trái mic (`flex: 1; max-width: 560px; height: 64px; radius-pill; font-size-md`) + nút gửi ➤ 64px; giữa ô nhập và mic cách `space-5`.

### 7.2 Màn hình trò chuyện — phone dọc
```
grid-template-rows: 72px 1fr auto auto    (top, stage, [typing], dock)
```
- `top` (72px): `<AnnieAvatar size={64}>` + chip trạng thái ở trái; nút ⌂ và ⓘ ở phải (64×64).
- `stage`: như tablet, `padding: var(--ek-space-4)`. Quiz trong Scene dùng 2 cột, lựa chọn ≥ 72px cao.
- `typing` (chỉ mock): ô nhập 56–64px + nút gửi 64px, ngay trên dock.
- `dock` (112px): mic 96px ở giữa.

### 7.3 Nút mic (trạng thái)
| Trạng thái | Hình | aria-label |
|---|---|---|
| sẵn sàng | nền `primary`, icon 🎤 trắng, `shadow-pop` | "Bấm để nói với Annie" |
| đang nghe | nền `success`, 2 vòng sóng lan (tắt khi reduced-motion) | "Annie đang nghe" |
| Annie đang nói | nền `surface`, viền `primary`, icon ✋ | "Chạm để ngắt lời" |
| đang kết nối/nghĩ | nền `primary-soft`, 3 chấm | "Đợi Annie một chút" |
| lỗi/không có mic | nền `danger-soft`, icon mic gạch | "Không dùng được mic" (và mở ô nhập chữ) |

### 7.4 Màn hình đồng ý phụ huynh
Dành cho người lớn: được phép nhiều chữ hơn (`font-size-sm/md`), tối đa 640px rộng, căn giữa, thẻ `surface`.

### 7.5 Gallery
`grid-template-columns: repeat(auto-fill, minmax(340px, 1fr))`, `gap: var(--ek-space-5)`. Mỗi thẻ: tiêu đề (icon + tên kind), khung hình `aspect-ratio: 4/3`, nút "Phóng to" để mở modal toàn màn hình. Hàng chip lọc theo nhóm (Toán / Tự nhiên / Tất cả) cuộn ngang được bên trong hàng của nó, trang không cuộn ngang. Phone: 1 cột.

## 8. Mockup văn bản

### 8.1 Đồng ý phụ huynh (tablet ngang)
```
┌──────────────────────────────────────────────────────────────────────┐
│                         [Annie 160 · idle]                           │
│                 Chào ba mẹ! Mình là Annie 👋                          │
│ ┌──────────────────────────────────────────────────────────────────┐ │
│ │ Trước khi bé trò chuyện, ba mẹ đọc giúp nhé:                     │ │
│ │  🎤  Giọng bé được gửi tới Google (Gemini) để trả lời ngay.      │ │
│ │  🚫  ProAnnie KHÔNG lưu ghi âm, không lưu lời nói của bé.         │ │
│ │  🧒  Dành cho bé 5–8 tuổi, nên có người lớn ở gần.                │ │
│ │  ⏹  Có thể dừng bất cứ lúc nào bằng nút ✋.                      │ │
│ │  ⓘ  Chi tiết: Luật BVDLCN 91/2025 · NĐ 356/2025  [Xem thêm]      │ │
│ │                                                                  │ │
│ │  [☐] Tôi là cha/mẹ/người giám hộ và đồng ý      (ô 32px, nhãn    │ │
│ │                                                   chạm cả dòng)  │ │
│ │                                                                  │ │
│ │        ┌──────────────────────────────┐                          │ │
│ │        │   ✓  Đồng ý và bắt đầu       │  (64px, primary,          │ │
│ │        └──────────────────────────────┘   disabled tới khi tick)  │ │
│ │           Dùng chế độ gõ chữ (không mic)   (link phụ, ink-soft)   │ │
│ └──────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

### 8.2 Trò chuyện (tablet ngang, chế độ mock)
```
┌──────────────────────────────────────────────────────────────────────────┐
│ [⌂]  [🖼]                                        (Thử nghiệm)   [ⓘ]      │ 64
├───────────────────┬──────────────────────────────────────────────────────┤
│                   │ ┌──────────────────────────────────────────────────┐ │
│   [ ANNIE 220 ]   │ │  🌧  Vì sao trời mưa?                (Scene title)│ │
│    (speaking)     │ │                                                  │ │
│                   │ │   ①☀️ Nắng ──▶ ②💨 Hơi nước ──▶ ③☁️ Mây ──▶ ④🌧    │ │
│  ( 🔊 Đang nói… ) │ │         (bước 2 đang focus: phóng to + viền pop) │ │
│                   │ │                                                  │ │
│ ┌───────────────┐ │ │ ─ ─ ─ ─ ─ ─ ─ ─ quiz (min 180px) ─ ─ ─ ─ ─ ─ ─ ─ │ │
│ │ "Nắng làm nước│ │ │  ❓ Mây làm từ gì?                                │ │
│ │  bay lên đó!" │ │ │  ┌──────┐  ┌──────┐  ┌──────┐                   │ │
│ └───────────────┘ │ │  │ 💧   │  │ 🪨   │  │ 🍬   │  (≥96px, chạm)    │ │
│                   │ │  │ Nước │  │ Đá   │  │ Kẹo  │                   │ │
│                   │ │  └──────┘  └──────┘  └──────┘                   │ │
│                   │ └──────────────────────────────────────────────────┘ │
├───────────────────┴──────────────────────────────────────────────────────┤
│   ┌───────────────────────────────────────┐ [➤]        ╭──────╮          │
│   │ ⌨ Bé hỏi Annie gì nào?                │            │  🎤  │ 112px    │ 136
│   └───────────────────────────────────────┘            ╰──────╯          │
└──────────────────────────────────────────────────────────────────────────┘
```
Live mode: bỏ ô nhập, mic ở chính giữa dock.

### 8.3 Trò chuyện (phone dọc)
```
┌──────────────────────────────┐
│ [Annie64] (👂 Đang nghe) [⌂][ⓘ]│ 72
├──────────────────────────────┤
│ ┌──────────────────────────┐ │
│ │ 🍎 3 + 2 = ?             │ │
│ │  🍎🍎🍎   ➕   🍎🍎        │ │
│ │                          │ │
│ │ ❓ Có mấy quả táo?        │ │
│ │ ┌────┐ ┌────┐            │ │
│ │ │ 4  │ │ 5  │  (≥72px)   │ │
│ │ └────┘ └────┘            │ │
│ │ ┌────┐ ┌────┐            │ │
│ │ │ 6  │ │ 3  │            │ │
│ │ └────┘ └────┘            │ │
│ └──────────────────────────┘ │
│ [⌨ Bé hỏi gì nào?      ][➤] │ (mock)
│           ╭────╮             │
│           │ 🎤 │ 96px         │ 112
│           ╰────╯             │
└──────────────────────────────┘
```

### 8.4 Gallery (tablet ngang)
```
┌──────────────────────────────────────────────────────────────────────┐
│ [←]  🖼 Thư viện hình                                                │
│ ( Tất cả ) ( 🔢 Toán ) ( 🌱 Tự nhiên )          ← chip 48–64px        │
├──────────────────────────────────────────────────────────────────────┤
│ ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐       │
│ │ 🔢 counting      │ │ 📏 number_line    │ │ 🧩 part_whole     │       │
│ │ ┌──────────────┐ │ │ ┌──────────────┐ │ │ ┌──────────────┐ │       │
│ │ │  (fixture    │ │ │ │  🐸 0─1─2─3─4 │ │ │ │   [ 5 ]      │ │       │
│ │ │   render 4:3)│ │ │ │              │ │ │ │  [2]  [3]    │ │       │
│ │ └──────────────┘ │ │ └──────────────┘ │ │ └──────────────┘ │       │
│ │        [⤢ Phóng to]│ │      [⤢ Phóng to]│ │      [⤢ Phóng to]│       │
│ └──────────────────┘ └──────────────────┘ └──────────────────┘       │
│  … 12 kind + hàng "Annie" hiển thị 5 state AnnieAvatar               │
└──────────────────────────────────────────────────────────────────────┘
```

## 9. Checklist trước khi giao (từ skill)
- [x] Chữ đạt tương phản ≥ 4.5:1 (đã đo, xem bảng §2)
- [x] Focus nhìn thấy rõ (`--ek-focus-ring`)
- [x] Tôn trọng `prefers-reduced-motion` (token + `annie.css`)
- [x] Phông tự host, có dấu tiếng Việt, OFL
- [ ] (W2/W5) Nút icon-only có `aria-label` tiếng Việt; vùng chạm ≥ 64px; không cuộn ngang ở 375 / 768 / 1024 / 1366px
- [ ] (W5) Kiểm tra chụp màn hình tablet ngang + phone dọc
- Ghi chú: skill khuyên "không dùng emoji làm icon". Với nội dung cho trẻ (`Picture`), spec cho phép emoji/SVG. Với **nút điều khiển** (mic, gửi, home), nên dùng SVG nội bộ thay emoji để hiển thị giống nhau trên mọi thiết bị. Emoji trong mockup chỉ là ký hiệu minh hoạ.

## 10. Minh hoạ v2 — "sách tranh" (2026-11-21)

Nguồn quyết định: skill `ui-ux-pro-max` (style `claymorphism` — *Best for: educational apps, children's apps*; UX "Excessive Motion: animate 1–2 key elements per view", "Reduced Motion"), sub-skill `design` (icon design: rounded, round cap/join, ít node, `<title>`/aria), `design-system` (thêm lớp token component `--ek-ill-*`, `--ek-backdrop-*`), `ui-styling` (canvas: "visual communication first", lặp hệ thống, chữ tối thiểu). Giữ nguyên nền kem, Baloo 2/Nunito, viền mực navy — chỉ tiến hoá.

### 10.1 Bộ tranh vẽ tay (`packages/edukit/src/pictures/art.tsx`)
- 51 khoá hay dùng (thời tiết, vòng đời ếch/bướm/gà, cây, quả, cơ thể, đồ vật, ký hiệu) vẽ bằng SVG inline thay emoji; emoji còn lại làm đuôi dài (người, xe…). `PICTURE_KEYS` chỉ **thêm** (`chrysalis`, `pizza`), không bỏ khoá nào.
- Lưới `viewBox 0 0 64 64`, chừa lề ~4px, phải đọc rõ ở 36px.
- Mỗi khối = **màu nền + mảng bóng lưỡi liềm dưới‑phải (`-shade`) + vệt sáng trắng trên‑trái + viền mực `--ek-ill-line` 2.5** (helper `Clay`). Nét mảnh dùng "nét kép" (mực 3.5px dưới, màu trên).
- Sinh vật và thời tiết thân thiện có mặt: 2 mắt chấm có đốm sáng, má hồng `--ek-ill-cheek`, miệng cười. Đồ vật/ký hiệu không có mặt.
- Màu chỉ lấy từ `--ek-ill-*` (tokens.css, lớp component); không dùng làm màu chữ.
- Khoá mới: thêm vào `ART` + `PICTURE_CATEGORIES` (giá trị `svg:<khoá>`), có test trong `test/v2-visuals.test.tsx`.

### 10.2 Phông nền theo chủ đề (Scene)
- `Scene(title, children, icon?, backdrop?)` — `backdrop` (tuỳ chọn, cuối): `sky | garden | water | space | home | classroom | none`; bỏ trống = tự chọn theo icon (×3) + khoá hình con (×1); không khớp → nền kem trơn.
- Nền là SVG `aria-hidden`, nằm sau mọi panel trắng, tông rất nhạt (`--ek-backdrop-*`), không bao giờ nằm sau chữ trẻ cần đọc (tiêu đề đứng trên nền nhạt vẫn ≥ 12:1).
- Icon tiêu đề đặt trong "huy hiệu" tròn trắng viền vàng.

### 10.3 Bước, vòng, dòng thời gian
- `StepTile` (v2): nền tô 13% màu `cat-n` của bước, viền 60%, hình trên "đĩa" tròn, số thứ tự trong vòng màu. **Active**: nền trắng, viền primary, phóng 1.08, vòng sáng + 1 vòng "thở" (`ek-pulse`, tắt khi reduced-motion). **Dim**: hình giảm bão hoà/0.68, nhãn `ink-soft` (7.3:1) — luôn đọc được, không dùng opacity cho chữ.
- Cycle: ray tròn nhạt + cung mũi tên viền mực mang màu bước đích; cung dẫn vào bước active màu primary có vạch trắng chạy (`ek-flow`, 1 phần tử chuyển động liên tục). Phone: lưới 2 hàng với mũi tên clay màu.
- ProcessSteps: "con đường" nhạt + mũi tên clay màu bước; mũi tên vào bước active nhích nhẹ.
- Timeline: đường có vạch giữa, nút tròn viền `cat-n` + số thứ tự.

### 10.4 Toán
- Phép tính dạng thẻ số (`Equation`): `[3] + [2] = [?]`, ô "?" hồng viền đứt (không chỉ bằng màu: có dấu ?).
- CountingObjects: khay vàng; nhóm > 5 xếp khung 10 (5 cột). EqualGroups: đĩa trắng có vành màu nhóm, viền mực. NumberLine: lá sen ở điểm đầu/cuối, mỗi cung có huy hiệu số bước + đầu mũi tên. FractionBar: `look` tuỳ chọn cuối `plain | pizza | chocolate` (phần tô = món ăn, phần còn lại viền đứt). Compare `> < =`: cái cân nghiêng về bên nhiều hơn. ClockFace: vành đỏ clay, số 12/3/6/9 to hơn, kim viền mực, tâm vàng.

### 10.5 Nhãn & Quiz
- LabeledScene: hình chính trên đĩa nắng nhạt; đường dẫn cong viền mực mang màu `cat-n` của nhãn; nhãn dạng viên thuốc có hình trong vòng màu.
- Quiz: hình lựa chọn 68px trên đĩa vàng nhạt; **đúng** → pháo giấy 16 mảnh + sao (1.2s, không render khi reduced-motion, khi đó còn 3 sao tĩnh); **sai** → lắc nhẹ + dấu ↻/✗. Ý nghĩa luôn kèm biểu tượng, không chỉ màu.

### 10.6 Chuyển động
- Tối đa 1–2 phần tử chuyển động liên tục mỗi màn: vòng thở của bước active + cung/mũi tên dẫn vào nó. Mọi animation mới (`ek-pulse`, `ek-flow`, `ek-nudge`, pháo giấy) tắt dưới `prefers-reduced-motion`.

Ảnh chụp v2: `docs/design/screenshots/v2/` (`1180-<kind>-s<bước>.png`, `390-…`, `tablet-talk-*`, `phone-talk-*`, `picture-sheet-a/b.png`). Ảnh cũ (trước) giữ ở `docs/design/screenshots/*.png`. Gallery hỗ trợ `/gallery?kind=cycle&step=2` để QA và có mục "Thư viện tranh" liệt kê mọi khoá.

## 11. v3 — "sách tranh đậm màu" (2026-11-29)

Lý do: bản v2 bị chê "nhạt, quá AI": thẻ trắng mờ trên nền kem, màu tô 13%, bước không focus bị làm mờ, và ~100/150 tranh vẫn là emoji hệ điều hành (3D Fluent trên Windows, Apple trên iPad) đặt cạnh tranh vẽ tay. Skill `ui-ux-pro-max` vẫn chọn claymorphism và cảnh báo *"muted colors + low energy"*; v3 làm đúng cảnh báo đó.

### 11.1 Ngôn ngữ nét chung
Khung, thẻ, nút và tranh dùng **cùng một nét**: viền mực navy 3px (`--ek-line`) + **bóng cứng** lệch xuống màu mực (`--ek-shadow-hard-sm/-hard/-hard-lg` = 3/5/8px), không dùng bóng mờ. Nhấn: nút lún xuống đúng bằng độ cao bóng. Hover: nhô lên 2px.

### 11.2 Màu
- Nền app: "bầu trời" `#A9DCFF` + chấm bi trắng 45% (`--pa-app-bg`). Sân khấu là trang giấy trắng nổi trên nền đó.
- Khay mic: dải vàng `secondary`. Mic: tròn xanh `primary`, viền mực 4px, bóng cứng 7px.
- Thẻ bước: nền `cat-n` pha **38%** với trắng (active 62%, dim 16%; không còn desaturate mạnh). Chữ luôn `ink` (≥ 4.5:1).
- Tiêu đề Scene: nằm trên "băng rôn" trắng viền mực; huy hiệu icon vàng nghiêng −6°.
- Phông nền Scene đậm hơn (`--ek-backdrop-*`).

### 11.3 Bộ tranh
Mọi khoá trong `PICTURE_CATEGORIES` đều là SVG vẽ tay (test `v3: every picture key is a hand-drawn SVG`). Emoji chỉ còn khi LLM tự viết thẳng một emoji lạ. Mã nguồn:
- `pictures/kit.tsx`: bộ công cụ vẽ chung (`Clay`, `Stroke`, `Hi`, `Face`, `BigEye`, palette `ill()`); thêm màu `skin`, `hair`, `blue`, `gray`, `dark` (+ `-shade`).
- `art.tsx` (v2) + `art-creatures`, `art-kitchen`, `art-world`, `art-travel`, `art-people` (v3). Khoá có trong bất kỳ file nào sẽ thắng emoji trong `PICTURE_CATEGORIES`.
- Soát bằng mắt: `cd packages/edukit && SHEET_OUT=sheet.png SHEET_KEYS=cat,dog npx vitest run --config scripts/sheet.config.ts` (bỏ `SHEET_KEYS` = toàn bộ; ô "EMOJI" = chưa vẽ).

### 11.4 Mã nguồn
- EduKit: `components/v3.tsx` (`EDUKIT_V3_CSS`, tiêm sau v1/v2).
- App: `apps/web/app/app-v3.css` (nạp sau `app.css`).
- Gallery: 3 tab Dạng hình / Bộ tranh (theo nhóm, tên tiếng Việt) / Annie; mỗi dạng hình có một dòng "dùng khi nào"; QA `?tab=pictures`.

### 11.5 Năm dạng hình mới (17 kind)
| kind | Component | Dùng khi | Bước (`focus_step`) |
|---|---|---|---|
| `phonics` | `SyllableBuilder(parts, word, picture?, tone?, showWord?, title?)` | ghép vần lớp 1: `b + a +` dấu huyền `= bà` | mỗi mảnh → dấu thanh (nếu có) → cả tiếng |
| `sorting` | `SortGroups(groups[{label, picture?, items[]}], title?)` | phân loại vào 2–3 rổ | mỗi rổ |
| `measure` | `MeasureBars(items[{label, picture?, length}], mode?, unit?, showNumbers?, title?)` | dài – ngắn, cao – thấp, đo bằng ô + thước | mỗi vật |
| `pictograph` | `PictureGraph(rows[{label, picture, count}], showCounts?, title?)` | biểu đồ tranh, nhiều nhất – ít nhất | mỗi cột |
| `food_chain` | `FoodChain(links[{label, picture}], title?)` | ai ăn ai (cỏ → thỏ → cáo) | mỗi mắt xích |

- Dấu thanh vẽ bằng SVG (không phụ thuộc font): ô chấm mờ tượng trưng chữ cái, dấu đặt đúng chỗ (nặng ở dưới).
- Bước active dùng chung "đèn sân khấu": vòng vàng + viền mực + nhô lên 4px; bước dim nhạt màu nền nhưng chữ vẫn `ink`.
- Tranh mới cho các dạng này: `grass`, `worm`, `mouse`, `snake`, `eagle`, `fox`, `ruler` (`pictures/art-extra.tsx`).
- Đã cập nhật: `VISUAL_KINDS` + tool `show_visual`, prompt Illustrator, fixture, persona Live, prompt Studio, kịch bản mock (5 câu mẫu), Gallery (nhóm mới "Tiếng Việt").

## 12. v4 — "thế giới Annie · đất sét mềm" (2026-11-30)

Lý do: v3 vẫn bị chê "2D đơn giản", các màn mỗi nơi một kiểu và màn cho bé lẫn với công cụ cho người lớn. Skill `ui-ux-pro-max` vẫn chọn claymorphism ("soft 3D, toy-like"); v4 làm đúng nghĩa 3D: Annie và khung cảnh là mô hình 3D thật, giao diện quanh đó dùng chất đất sét mềm. Chữ, phông, bảng màu, vùng chạm và quy tắc reduced-motion của các mục trên giữ nguyên.

### 12.1 Chất liệu (thay §11.1)
Bỏ viền mực + bóng cứng ở khung, thẻ, nút. Khối nổi nhờ ba lớp: **cạnh dày** cùng tông màu ở đáy (`0 Npx 0 <màu nền đậm hơn>`; nền trắng dùng `--ek-clay-edge`, giấy kem dùng `--ek-clay-edge-paper`), **bóng mềm** (`--ek-clay-drop`, `-sm`) và **vệt sáng trong** phía trên (`--ek-clay-hi`). Bo góc 24–34px. Nhấn: lún đúng bằng độ dày cạnh. Nét mực chỉ còn ở nét vẽ thật (trục số, vạch thước, tranh SVG).

### 12.2 Annie 3D và thế giới
- `apps/web/src/world/annieScene.ts` dựng Annie chibi bằng khối cơ bản của three.js (không dùng file mô hình): tóc bob hai búi, kẹp sao, áo xanh, váy vàng, giày đỏ; cùng đồi cỏ, cầu vồng, cây, hoa, mây, sao. Năm trạng thái như §5; thêm vẫy tay lúc mở trang, mắt và đầu nhìn theo chuột, nhảy lò cò khi đổi chỗ.
- `AnnieWorld.tsx` là lớp nền toàn màn hình (`.pa-world`), nạp three.js động. Không có WebGL (máy yếu, mất context, jsdom) → `onReady(false)` và màn hình hiện lại Annie SVG.
- **Vị trí Annie do CSS quyết định**: cảnh 3D đọc khung "neo" trong DOM (nút Annie ở `/talk`, `.pa-consent-annie`, `.ht-annie`) và đặt Annie đứng vừa khung đó. Sửa bố cục chỉ cần sửa CSS.
- Reduced motion: tắt mọi vòng lặp (mây, thở, chớp mắt, nhảy), giữ tư thế tĩnh theo trạng thái.
- Miệng khi nói hiện là chuyển động giả lập, chưa theo âm lượng thật.

### 12.3 Màn trò chuyện: hai cảnh (thay §7.1–7.2)
`.pa-talk[data-scene]`:
- `hero` (chưa có hình): Annie ở giữa, bong bóng lời bên phải, thẻ gợi ý dạng khối đồ chơi nằm trên đồi cỏ (kèm thẻ "Làm theo Annie"), mic ở dưới.
- `lesson` (có hình hoặc đang vẽ): Annie nép sang trái và quay nhìn bảng, tấm bảng giấy (`.pa-stage`) trượt vào. Điện thoại: Annie nhỏ ở hàng trên cùng với bong bóng lời.

Thanh trên chỉ còn chip "Thử nghiệm", nút phụ đề và nút "Ba mẹ". `/talk?mock=1&q=…` tự hỏi một câu để QA/chụp màn hình.

### 12.4 Sơ đồ app
- Cho bé: `/talk` và `/howto` ("Làm theo Annie", cùng thế giới 3D, Annie đứng cạnh thanh đầu trang).
- Cho người lớn: `/parents` (góc ba mẹ) là nơi duy nhất dẫn tới `/studio`, `/gallery`, `/lab/pipeline`, phần quyền riêng tư, bật/tắt phụ đề và xem lại màn đồng ý. Chưa có khoá chống bé bấm vào.
- `/` (đồng ý): Annie 3D bên trái, thẻ nội dung bên phải.

### 12.5 Mã nguồn
- EduKit: `components/v4.tsx` (`EDUKIT_V4_CSS`, tiêm sau v3 trong `Scene.tsx`), token `--ek-clay-*` trong `theme/tokens.css`.
- App: `apps/web/app/app-v4.css` (nạp sau v3; đổi nghĩa `--pa-line`, `--pa-hard*` nên các quy tắc v3 tự đổi chất liệu), khối v4 cuối `howto.css`, `studio.css`, `lab.css`.
- Bản phác đã duyệt: `.superpowers/brainstorm/*/content/annie-world-v4.html` (không commit).

### 12.6 Chỉnh sau khi xem thử (2026-12-02)
- **Không có ô gõ ở màn của bé.** Bé mầm non chưa biết chữ: `/talk` và `/howto` chỉ còn mic và thẻ hình. Mic bị chặn → thẻ lỗi có nút "Dùng thẻ hình" (phiên không mic, vẫn giọng Annie). Người lớn muốn gõ câu hỏi thì dùng Studio trong góc ba mẹ.
- **Nút nhà** (góc trên trái, chỉ hiện khi có bảng hình): cất bảng, đưa bé về màn chào để chọn thẻ khác.
- **Bảng hình một mặt phẳng.** Trước: giấy kem → phông cảnh của Scene → tấm trắng → hình. Nay giấy kem là nền duy nhất: `EDUKIT_V4_CSS` ẩn `.ek-backdrop` và làm `.ek-panel` trong suốt; chỉ **câu đố** còn là một thẻ riêng (vùng bé bấm). Thứ bậc: tiêu đề → hình chính → thẻ câu đố. Prop `backdrop` của Scene vẫn nhận nhưng không còn vẽ.
- Tablet thấp (cao ≤ 900px, ngang): ẩn dòng phụ đề của vòng tròn và thu lề bảng để vòng đủ chỗ.
