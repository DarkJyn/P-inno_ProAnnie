# How-to Visual (`/howto`): hướng dẫn thực tế từng bước có hình động

Ngày: 2026-11-29 · Trạng thái: thử nghiệm

## Ý định
Mở rộng ProAnnie sang một domain mới: **visualize tutorial ngoài đời thực** (lắp xe đạp, gấp ngôi sao giấy, …)
để người xem tiếp nhận nội dung hướng dẫn dễ hơn. Dành cho **mọi lứa tuổi**, đặt ở trang riêng `/howto` để thử nghiệm,
không đụng tới luồng trẻ em (`/talk`, `/studio`).

## Mục tiêu / Không làm / Thất bại nếu
- Mục tiêu: hỏi bất kỳ tutorial nào → thấy **thành phẩm** trước, rồi hình được **dựng dần qua từng bước**; bước đang xem
  được làm nổi bật (bộ phận mới bay vào, bộ phận đang thao tác phát sáng, phần đã xong mờ đi, phần chưa tới hiện bóng mờ).
  Hover bước ↔ hover bộ phận làm sáng lẫn nhau. Đọc to từng bước (TTS trình duyệt vi-VN).
- Không làm (bản đầu): voice/Gemini Live, lưu lịch sử, chia sẻ, hình chụp/ảnh sinh bằng diffusion.
- Thất bại nếu: hình sinh ra chèn được mã (XSS), trang trắng khi Gemini lỗi, hoặc các bước không khớp hình.

## Các hướng đã cân nhắc
1. **Bộ bài vẽ tay sẵn**: đẹp, chuyển động chỉnh kỹ, nhưng chỉ vài chủ đề.
2. **Chủ đề mở, model tự vẽ SVG chia lớp** ← *đã chọn* (người dùng đồng ý): phủ mọi chủ đề, chất lượng hình dao động.
3. Ghép từ thư viện hình khối có sẵn: vẫn dao động mà lại hạn chế; loại.

Bài vẽ tay (xe đạp, ngôi sao) vẫn làm, dùng cho chế độ mock / dự phòng và làm chuẩn so sánh.

## Thiết kế
**Mô hình dữ liệu `HowtoGuide`** (`apps/web/src/howto/schema.ts`):
- `title`, `summary`, khung vẽ cố định `400×300`.
- `parts[]` (≤ 16): `{id, label, svg, enter}`. Mỗi bộ phận là một nhóm SVG vẽ **ở đúng vị trí cuối cùng**;
  `enter` = hướng bay vào (`top|bottom|left|right|pop|fade`).
- `steps[]` (2–8): `{title, detail, show[], hide[], focus[], tip?}`. Tập hiển thị tại bước k = cộng dồn show − hide.
  Lắp ráp = chỉ `show`. Biến đổi hình dạng (gấp giấy, nấu ăn) = `hide` trạng thái cũ + `show` trạng thái mới.
- Kiểm tra tham chiếu: mọi id trong steps phải tồn tại.

**An toàn SVG**: server parse SVG model trả về bằng tokenizer whitelist (`sanitize.ts`) thành **cây JSON**
`{tag, attrs, children | text}`; chỉ cho phép thẻ hình học + text, thuộc tính hình học/màu, không `url(`, không href,
không style/event. Client dựng cây bằng React (không `innerHTML`).

**API** `POST /api/howto {question}` → JSON `{source, model, fallback?, guide}`. Cùng lớp bảo vệ như Studio: same-origin,
rate limit theo IP, body ≤ 1 KB, câu hỏi ≤ 200 ký tự, không log nội dung. Không key / `?mock=1` / Gemini lỗi → bài mẫu
gần nhất (meta `fallback`). Model: `GEMINI_HOWTO_MODEL` → `GEMINI_TUTOR_MODEL` → illustrator model. Gemini trả JSON
(`responseMimeType: application/json`), câu hỏi chỉ nằm trong khối dữ liệu của user message.

**Trang `/howto`**: ô nhập + gợi ý; sân khấu SVG bên trái, danh sách bước bên phải (xếp dọc trên điện thoại).
Hai pha: *Thành phẩm* (toàn bộ hình cuối) → *Từng bước* (trước/sau, phím ←/→, tự chạy kèm đọc to). Nhãn nổi trên bộ phận
đang thao tác. Tôn trọng `prefers-reduced-motion`.

## Để lại cho người làm
Chi tiết hiệu ứng CSS, câu gợi ý, câu chữ prompt.

## Vòng 2 (2026-11-29): video tua được, hình đẹp hơn, bước theo động tác
Phản hồi: gấp ngôi sao cần xem như video thay vì các ảnh rời; hình Gemini xấu; các bước quá chung.

**Các hướng cho "video gấp"** — 1) morph liên tục giữa các trạng thái ← *đã chọn*; 2) bộ mô phỏng gấp giấy
(hình học thật, chỉ gấp phẳng, model hay sai hình học); 3) sinh video bằng Veo (chậm 1–3 phút, tốn phí, sai động tác,
không khớp từng bước).

- **Dòng thời gian**: vị trí `pos ∈ [0, n)`; phần nguyên = bước, 40% đầu mỗi bước là chuyển cảnh (t: 0→1, ~1,3 s),
  phần còn lại giữ hình trong lúc đọc (đọc chưa xong thì chờ). Thanh tua kéo được; bấm bước = nhảy tới rồi chạy chuyển cảnh.
- **Morph** (`morph.ts`, tự viết): SVG ẩn vẽ mọi bộ phận, lấy mẫu 72 điểm/hình (`getPointAtLength` + `getCTM`),
  ghép hình theo thứ tự, xoay/đảo vòng cho khớp, nội suy điểm + màu; thiếu hình thì co về tâm. Cặp morph của bước =
  `hide[i]` ↔ `show[i]`. Không đo được (jsdom) → hoà mờ.
- **Lắp ráp**: bộ phận mới trượt vào theo `enter`, nhịp theo t (tua được).
- **Phong cách** (gợi ý ui-ux-pro-max: flat design, 4–6 màu đặc, nét sạch, liên tục không gian): bảng 14 màu ấm,
  mỗi màu có tông tối; mỗi khối = nền + mảng tối dưới/phải + điểm sáng trắng trên/trái, viền mực 4. Màu model được
  kéo về màu gần nhất trong bảng (`palette.ts`). Bóng đổ tự thêm dưới thành phẩm.
- **Bước**: viết như người đang làm, mỗi bước một động tác bắt đầu bằng động từ; tối đa 14 bước, 20 bộ phận.
  Bước chỉ thao tác (siết, chỉnh, kiểm tra) không thêm bộ phận, chỉ `focus`.
- Bài mẫu: xe đạp 13 động tác; ngôi sao 10 trạng thái, mỗi trạng thái đúng 3 hình (thân, đuôi, nếp) để morph mượt.
- QA: `?at=8.2` dừng giữa chuyển cảnh; `GEMINI_HOWTO_MODEL` để thử model mạnh hơn.
