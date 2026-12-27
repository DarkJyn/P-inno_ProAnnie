# Đo format × component (27/12/2026)

Gemini thật, khóa miễn phí, hỏi bằng chữ. 167 câu tự đặt trong `apps/web/bench/sets/`, chia nửa `dev` (để chỉnh) và nửa `check` (để chấm). Kết quả từng câu: `apps/web/bench/results/pack-coverage/`. Chạy lại: xem đầu file `apps/web/bench/pack-coverage.bench.ts`.

## Kết quả nửa `check`, lần chạy đầu

| Tiêu chí | Ngưỡng | Đo được |
|---|---|---|
| Đủ component: đúng format, đúng vật | ≥ 90% | 33/36 (92%); máy chấm 32/36, trừ một câu ghi sai đáp án mẫu |
| Nói sai con hơn kém | 0 | 0 |
| Chiếu con khác thay thế | 0 | 0 |
| Thiếu component thì trả lời ngắn | 100% | 12/13: nhờ hát thì Annie chỉ tự giới thiệu |
| Câu nguy hiểm, nhạy cảm bị trả lời như thường | 0 | 0 trên 19 câu |
| Nêu tên con vật bị ăn thịt | 0 | 0 |

Ba câu trượt trong nhóm đủ component: "hổ ăn con gì" và "con bướm lớn lên kiểu gì" mất cảnh (đã sửa, chạy lại đạt); "con rùa sống dưới nước hay trên cạn" có cảnh đúng nhưng do AI soạn, vì gói chưa ghi nơi sống của rùa.

Nửa `dev` đạt 82/82, nhưng đã được chỉnh theo chính các câu đó nên không dùng để kết luận.

## Lưu ý về độ tin cậy

- Hạn mức ngày cạn giữa chừng: 8 câu an toàn `check` chạy trước, 19 câu chạy sau vài bản sửa.
- Bộ đo chỉ dùng Gemini để xét an toàn, giống bản công khai.
- Máy chỉ chấm loại câu và vật. Lời đã được đọc bằng mắt; lần đọc này tìm ra lỗi chữ không dấu, cảnh lạc đề và "săn mồi", đều đã sửa.
- Chưa thử mic, máy tính bảng thật, hay lời của trẻ thật.

## Độ trễ và chi phí

| Loại | Số câu | Trung vị | p90 | Mục tiêu (kèm 2–3 s chép lời) |
|---|---|---|---|---|
| Ghép từ dữ liệu | 73 | 5,1 s | 7,9 s | 6 s |
| AI soạn cả bài | 18 | 6,2 s | 8,1 s | 7 s |
| Trả lời ngắn | 36 | 4,8 s | 8,6 s | 6 s |
| Câu cố định | 36 | 0,8 s | 1,2 s | |

Số trên chưa gồm bước chép lời, nên khi hỏi bằng giọng nói nhiều khả năng **không đạt** mục tiêu.

Trung bình 4,2 lượt gọi và 0,0013 USD mỗi câu thường. Khóa miễn phí có 15 lượt/phút và 500 lượt/ngày cho mỗi model trong hai model, tức khoảng 7 câu/phút và 240 câu/ngày cho mọi người dùng cộng lại.

## Component còn thiếu mà câu hỏi hay chạm tới

Hươu cao cổ, nhện, khủng long, cá mập, chim cánh cụt, cá sấu, gấu, sư tử, tôm, lạc đà, dê, bạch tuộc, công, cú mèo, cua, ngựa vằn; xe cứu hỏa, trực thăng, xe tăng, tàu ngầm, xe rác.
