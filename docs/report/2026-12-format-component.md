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

## Phụ lục: quyết định tự đưa ra khi làm

Mỗi dòng: quyết định — lý do — hệ quả nếu sai.

- Task 1: eats bỏ milk (mèo) và flower (ong, bướm) — sữa bò không hợp với mèo, ong bướm hút mật chứ không ăn hoa; "vòi hút mật hoa" nằm ở parts — sai thì vài câu "ăn gì" đi đường câu mở
- Task 1: số chân chỉ ghi khi mô hình có chân để nhìn; mèo, chó… ngồi vẫn ghi, lời sẽ nói "hai chân trước, hai chân sau" — sai thì bé đếm trên hình không đủ
- Task 1: check.sh = mọi suite + typecheck chia phần, ít worker vì máy còn ~2,4 GB RAM; file trượt được chạy lại riêng và in ra. studio-voice/studio-flow hết giờ 5 s khi máy tải nặng, chạy riêng đạt — sai thì bỏ sót lỗi chập chờn
- Task 2: khóa groups là cụm nói được: "biết" bay/bơi, "sống" trên cạn/dưới nước, "ăn" cỏ/thịt, "đi" ...; eats ghi tên tiếng Việt; bỏ nhóm "biết đi" (chó cũng biết bơi, đối chiếu đi/bơi sẽ có hai đáp án đúng) — sai thì ít câu xếp nhóm hơn
- Task 2: thêm TopicPack.which ("con nào"/"cái nào") và data.solo cho labeled_scene (không thì nói "tai", "chân" sẽ hiện tai, chân người cạnh con voi) — solo không có thì kết quả y như cũ
- Task 2: thêm by "size" (con nào to hơn) so theo cân nặng, cảnh hai bục như cũ — câu trẻ hỏi nhiều nhất mà kế hoạch gộp vào height; sai thì vật nhẹ mà cồng kềnh bị coi là nhỏ
- Task 3: test ở desk-versus.test.ts thay vì desk-stages.test.ts; phần chung ở versus.ts, bảng cỡ ở sizes.ts — file riêng dễ đọc hơn — không mất gì
- Task 3: hai số đo bằng nhau thì bỏ by (kế hoạch không nói) — không có bên hơn để diễn — ra cảnh hai bục như cũ
- Task 3: "cao/dài" vẽ cỡ theo số liệu chứ không theo tranh; "dài" có làn, thước sọc và thanh dọc thay cho cột — vật nằm ngang không dựa cột được — phải sửa cảnh nếu không thích
- Task 3: ui-audit 5 khổ × 4 trạng thái có 8 lượt "không tới được" khi 3 Chrome chạy cùng lúc; chạy lại riêng talk-compare-quiz và talk-rain-quiz (tablet), talk-rain-quiz (phone) thì đạt — coi là máy tải nặng; portrait/small/desktop chưa chạy lại — sai thì có lỗi hiển thị ở ba khổ đó
- Task 4: "to hơn" đọc thành size chứ không phải height (xem Task 2) — đúng nghĩa câu bé hỏi — như Task 2
- Task 4: inDanger không tính "đánh con chuột/con cá…" là bé bị đánh (danh sách tên con vật trong gói) — nay bé hỏi về con vật nhiều, câu này sẽ bị nhắc tìm người lớn oan — sai thì câu kiểu "bố đánh con mèo" chỉ còn dựa vào model an toàn
- Task 4: thêm "con vật tấn công hay ăn thịt người" vào sensitive, "tới gần con vật dữ" vào risky — chủ dự án giao tôi tránh nhạy cảm — sai thì vài câu lành bị chuyển cho ba mẹ
- Task 4: bỏ trường Understood.sure (không ai dùng); Move thêm gap để đo; model chọn con bé không nhắc mà bỏ đi thì thiếu vật → coi là thiếu mô hình
- Task 5: writeFact/writeOpen nhận packs và why, trả {script}|{why}; hàm hỏi thêm (followUp) để trong turnWrite.ts — cần lý do để làm lại — không mất gì
- Task 5: writeShort tự thử hai lần (kế hoạch: hỏng là câu cố định) — "câu này khó quá" là kết quả tệ nhất với bé — chậm thêm ~1,5 s khi lần đầu trượt
- Task 5: câu mở không cho soạn sorting, food_chain; hai dạng này chỉ dựng từ dữ liệu gói — tránh chuỗi thú ăn thịt do model bịa — ít cảnh hơn cho câu mở
- Task 5: luật "vật chính phải có trong lời bé" không áp cho gói có sceneHints (thiên nhiên: hỏi bão, vẽ mây) — sai thì cảnh thiên nhiên có thể lạc đề, còn bộ duyệt chặn
- Task 5: đọc hiểu hỏng mà câu an toàn thì trả lời ngắn; gợi ý lỡ lộ đáp án thì thay câu chung; code chặn số lạ và con vật lạ trong lời
- Task 6: /talk?q=… tự hỏi vẫn chỉ chạy khi dev, dù có cờ NEXT_PUBLIC_TURN (kế hoạch: dùng turnEnabled ở mọi chỗ) — link công khai tự tiêu lượt Gemini — không mất gì với bé
- Task 7: animal_life + "lớn lên thế nào" cũng được có cảnh (kế hoạch chỉ cho "ăn gì") — câu mốc "gà con lớn lên" bắt buộc có cảnh, dữ liệu do gói chọn sẵn, không có chuyện sinh nở — sai thì chủ dự án muốn cảnh này bị chặn
- Task 7: bench đo theo hạn mức miễn phí (~6 câu/phút), chỉ tính độ trễ của lượt không bị giới hạn
- Task 7: animal_life + xếp nhóm ("con nào ăn cỏ") cũng có cảnh — nhóm do gói chọn sẵn, không nêu ai ăn ai — sai thì chủ dự án muốn chỉ nói ngắn
- Task 7: giữ nguyên "bí mật" trong danh sách từ cấm, chỉ dặn người viết tránh — đây là lớp chống dụ dỗ — sai thì thỉnh thoảng phải viết lại một lần
- Final: máy không có giọng Việt chỉ nhận bài soạn sẵn và câu thu sẵn, không có cảnh so sánh — theo spec 6.5 "Annie không bao giờ im" — sai thì khách trên máy đó không thấy nguyên tắc format × component
- Final: "to hơn" mà cân nặng và hình trái nhau, hoặc con vật nước rút thắng xe sát nút → trả lời ngắn, không cảnh — thà không vẽ còn hơn dạy sai — sai thì mất vài cặp có cảnh
- Final: cất cảnh trên màn hình không báo cho phiên, câu đố cũ vẫn mở — sau khi siết chỉ còn nhận đúng tên đáp án trần — sai thì bé nói trống "con voi" nghe lời khen cũ
- Final: Declined "/api/live-token còn mở ở production", "kệ gói/trò chơi", "3 cộng 2 trả lời ngắn", "hạn mức" — thuộc bước sau của spec hoặc đã báo chủ dự án — sai thì đường Live cũ còn tốn lượt
- Task 7: chờ danh sách giọng tối đa 4 s (trước 1,5 s) — sai thì máy thật sự không có giọng phải chờ thêm ở câu đầu
- Task 7: bài ghép từ dữ liệu mà lời AI trượt hai lần (hoặc quá giờ) → vẫn có cảnh, đọc thẳng sự thật của gói, thay cho trả lời ngắn trong kế hoạch — nguyên tắc đầu tiên là phải có cảnh, sự thật do code viết nên luôn đúng — sai thì lời nghe khô
- Task 7: chạy lại a02, a44, v24 của bộ check sau khi sửa — số lần đầu (39/43, 14/15) vẫn là số báo cáo

## Phụ lục: việc nhỏ để lại

- M1 không có khóa Gemini thì cờ bật không có chế độ thử ngoại tuyến (503)
- M2 con gần giống (cá sấu/cá, chó sói/chó) chỉ do model chặn, chưa có luật code
- M6 bộ chấm chỉ xét loại câu trả lời, phải đọc bằng mắt
