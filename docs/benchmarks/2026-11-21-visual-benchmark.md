# Benchmark: vẽ hình bằng EduKit so với để LLM tự vẽ

Ngày đo: 2026-11-21 · Key Gemini của dự án · Script: `apps/web/bench/` (chạy lại: `cd apps/web && npx vitest run --config bench/vitest.config.ts`) · Dữ liệu thô: `apps/web/bench/results/`.

## Cách đo

24 câu hỏi thật của trẻ (2 câu × 12 dạng hình, file `bench/plans.ts`). Mỗi câu đi qua các cấu hình:

| | Cấu hình | Model | Đầu ra |
|---|---|---|---|
| **A** | **Kiến trúc hiện tại** | gemini-3.5-flash-lite, thinking MINIMAL | OpenUI Lang dùng EduKit |
| B | Cùng model, tự vẽ | gemini-3.5-flash-lite, thinking MINIMAL | HTML + SVG tự do |
| C | LLM mạnh hơn tự vẽ | gemini-3.7-flash, cấu hình mặc định | HTML + SVG tự do |
| D | LLM mạnh hơn + EduKit | gemini-3.7-flash, thinking LOW | OpenUI Lang dùng EduKit |
| E | Gemini 4 tự vẽ | gemini-4-hydrogen, cấu hình mặc định | HTML + SVG tự do |

A và B chạy đủ 24 câu. C, D, E chạy 6 câu (counting, number_line, process_steps, cycle, labeled_scene, clock) vì với key hiện tại các model này xếp hàng 1–5 phút mỗi lời gọi.

Chỉ số: thời gian tới byte đầu (TTFB), thời gian tới khung hình đầu tiên vẽ được (OpenUI: dòng `root` + một statement; HTML: thẻ `</svg>` đầu tiên), tổng thời gian, **thời gian sinh** = tổng − TTFB (loại phần chờ hàng đợi), token vào/ra/thinking lấy từ `usageMetadata`, chi phí theo bảng giá aistudio.google.com/docs/pricing (đọc 2026-11-21; thinking tính như output).

## Kết quả phần hình

| | Trung vị tổng | p90 tổng | Khung đầu | Thời gian sinh | Token vào | Token ra (+thinking) | Chi phí / hình | × so với A |
|---|---|---|---|---|---|---|---|---|
| **A hiện tại** | **1,1 s** | **1,9 s** | **1,0 s** | **0,1 s** | 3.950 | **105** | **$0,00145** | 1× |
| B Flash-Lite HTML | 5,6 s | 6,3 s | 2,4 s | 4,5 s | 271 | 2.085 | $0,00529 | 3,6× |
| C 3.7 Flash HTML | 40,8 s | 198 s | 20,5 s | 32,3 s | 286 | 4.730 (+990) | $0,0217 | 15× |
| D 3.7 Flash + EduKit | 73 s* | 121 s* | 72 s* | **0,2 s** | 3.959 | 120 | $0,0034 | 2,4× |
| E Gemini 4 Hydrogen HTML | 135 s* | 173 s* | 119 s* | 27,4 s | 309 | 5.503 (+998) | $0,0492 | 34× |
| Gemini 4 Carbon HTML (ước tính) | – | – | – | – | 286 | ≈5.720 | ≈$0,116 | ≈80× |

\* Gồm thời gian chờ hàng đợi của server (key hiện tại). Cột "Thời gian sinh" mới so sánh được giữa các model.
Carbon trả 429 (hết hạn mức) nên không đo được; ước tính bằng hồ sơ token của C × giá Carbon từ 01/12/2026 ($4 / $20 per 1M).
Giá gemini-3.7-flash không có trên trang giá; tạm dùng giá 3.6/3.8 Flash ($0,75 / $3,75).

Tỉ lệ hợp lệ (trên các lời gọi hoàn tất): A 21/21, B 16/16, C 6/6, D 4/4, E 4/4. Lời gọi thất bại đều do server (429 hết hạn mức, 503 quá tải, quá hạn 6 phút), không do định dạng: A 3/24, B 8/24, D 2/6, E 2/6.
HTML có chứa `<script>`: B 5/16, C 6/6, E 3/4 → phải chạy trong sandbox, không nhúng thẳng vào app trẻ em.

### Vì sao A nhanh và rẻ

- **Output ngắn 20–50 lần**: A trả trung bình 105 token (≈300 ký tự, 3–5 dòng OpenUI), C/E trả 4.700–5.500 token HTML (≈12.000 ký tự). Token output đắt gấp 8 lần input, và thời gian sinh tỉ lệ với số token output.
- **Định dạng quan trọng hơn model**: cùng gemini-3.7-flash, tự vẽ HTML mất 32 s sinh, dùng EduKit mất 0,2 s (D). Model mạnh hơn không làm phần hình đẹp hay nhanh hơn khi đã có bộ component.
- **Vẽ dần ngay từ byte đầu**: A có khung hình gần như cùng lúc với byte đầu (1,0 s). HTML phải chờ trọn thẻ `<svg>` đầu tiên.
- **Đổi lại, A tốn input** (≈3.950 token system prompt EduKit mỗi lần gọi), nhưng input rẻ ($0,30/1M).

### Chất lượng

Output HTML của LLM lớn đẹp (xem `bench/results/samples/C-cycle.html`), nhưng mỗi lần gọi một phong cách khác nhau, có script nhúng, và không tương tác theo chuẩn của app (đồng bộ bước với lời Annie, quiz gửi kết quả về Annie). EduKit cho phong cách thống nhất, đã kiểm tra tương phản và kích thước chạm cho trẻ, có `focus_step` và quiz tích hợp.

## Phần giọng nói (Gemini Live, gemini-3.8-live)

5 câu hỏi, cấu hình y hệt app (`bench/live.bench.ts`). Giá: text vào $0,75, audio vào $3, audio ra $12, thinking $4,50 per 1M.

| Câu hỏi | Lượt con | Tool call | Âm thanh đầu | Token text vào | Audio vào | Audio ra | Thinking | Chi phí |
|---|---|---|---|---|---|---|---|---|
| Vì sao trời mưa? | 5 | 4 | 1,8 s | 11.906 | 1.587 | 491 | 415 | $0,0215 |
| Con ếch lớn lên như thế nào? | 3 | 2 | 2,2 s | 6.968 | 757 | 319 | 493 | $0,0135 |
| 3 cộng 2 bằng mấy? | 2 | 1 | 4,1 s | 4.528 | 456 | 360 | 1.432 | $0,0155 |
| Hình tam giác có mấy cạnh? | 2 | 3 | 1,4 s | 4.528 | 456 | 247 | 305 | $0,0091 |
| Vì sao có ngày và đêm? | 4 | 4 | 2,0 s | 9.457 | 1.364 | 595 | 612 | $0,0211 |

Trung bình **$0,016 / lượt hỏi**, gấp ≈11 lần phần hình. Mỗi phản hồi tool (`show_visual`, `focus_step`) mở một lượt con và **toàn bộ ngữ cảnh (~2.000 token persona + lịch sử) bị tính lại**.

## Chi phí ước tính theo quy mô

1.000 bé × 10 câu hỏi/ngày × 30 ngày = 300.000 lượt/tháng:

| | Phần hình / tháng |
|---|---|
| A hiện tại | ≈ $435 |
| C 3.7 Flash HTML | ≈ $6.500 |
| E Gemini 4 Hydrogen HTML | ≈ $14.800 |
| Gemini 4 Carbon HTML (ước tính) | ≈ $34.700 |
| Giọng nói Gemini Live (chung mọi phương án) | ≈ $4.840 |

## Tối ưu tiếp theo (theo mức tiết kiệm)

1. **Bỏ `focus_step` qua tool** (giọng nói, ≈ −40–60% chi phí Live): suy ra bước đang nói từ transcript của Annie ở client, hoặc để Annie gọi một tool duy nhất. Mỗi `focus_step` hiện tốn thêm một lượt con ≈ 2.500 token input.
2. **Context caching cho prompt EduKit** (phần hình, ≈ −70%): 3.950 token system prompt giống nhau mọi lần; giá cache $0,03/1M thay vì $0,30/1M → ≈ $0,0004/hình.
3. **Rút gọn persona Annie** (~2.000 token text vào mỗi lượt con).
4. **Theo dõi hạn mức**: A gặp 3/24 lỗi 429 khi chạy liên tục. Bật billing tier cao hơn trước khi chạy với nhiều bé, và giữ fallback hình mẫu đang có.

## Giới hạn của phép đo

- Một key, một thời điểm; model lớn đang quá tải nên thời gian tổng của C/D/E bị hàng đợi chi phối. Dùng cột "Thời gian sinh" để so sánh kiến trúc.
- C/D/E chỉ 4–6 mẫu; A/B 16–21 mẫu.
- Không đo được Gemini 4 Carbon/Neon (429); không có key OpenAI/Anthropic nên không đo model ngoài Google.
- Tiêu chí "hợp lệ" của HTML chỉ kiểm cấu trúc (SVG cân, có nút quiz), không chấm đúng kiến thức.
