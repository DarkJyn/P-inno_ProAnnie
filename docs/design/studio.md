# Annie Studio (`/studio`)

Luồng chữ + giao diện riêng để chứng minh OpenUI Lang dùng được cho giáo dục. Không đụng luồng giọng `/talk`; dùng chung EduKit, Illustrator và hợp đồng `VisualPlan`.

## Luồng

```
câu hỏi chữ ─▶ /api/studio (một SSE) ─▶ meta → text… → plan → ui… → done
                 │ Gemini viết lời Annie, rồi dòng <<<PLAN>>> + JSON VisualPlan
                 │ Illustrator (Gemini) stream OpenUI Lang từ plan
                 └ không key / ?mock=1 / Gemini lỗi trước chữ đầu → kịch bản mẫu
client: lời hiện dần · <Renderer> dựng hình từ mã đang stream · Inspector đo và kiểm chứng
```

- Hợp đồng sự kiện: `apps/web/src/studio/events.ts`. Pipeline server: `src/server/studio.ts` (tách lời/plan ở `replySplit.ts`, kịch bản mẫu ở `studioMock.ts`).
- Chế độ mẫu tổng hợp mã OpenUI Lang từ `plan.data` cho đếm, tia số (trừ), chia đều, nên số liệu khớp câu hỏi; các dạng khác dùng fixture EduKit.
- Câu hỏi của bé chỉ nằm trong khối dữ liệu JSON của user message, không vào system prompt.
- Chống lạm dụng: Origin cùng origin, 10 lượt/phút/IP, body ≤ 1 KB, câu hỏi ≤ 200 ký tự.

## Giọng Annie đọc to

- Dùng đúng giọng trình duyệt vi-VN của app (`voice/browserVoice.ts`, một giọng duy nhất); công tắc "Annie đọc to" ở cột trái và thanh trên, nhớ lựa chọn trong localStorage, hiện tên giọng đang dùng.
- Đọc từng dòng ngay khi dòng đó đủ (không chờ cả câu trả lời). Dòng bước nào đang đọc thì bước đó sáng trên hình (`focus_step`), đọc câu hỏi cuối thì bỏ sáng. Annie đổi sang trạng thái "đang nói" theo lời thật.
- Bé bấm đáp án: Annie đọc phản hồi. Nút "Nghe Annie đọc lại" / "Dừng đọc" dưới lời giải; hỏi câu mới hoặc bấm Dừng thì ngắt lời.
- Máy không có giọng tiếng Việt: Annie im lặng nhưng hình vẫn chạy theo nhịp chữ. Chrome chặn đọc khi chưa có tương tác, nên `?q=` tự hỏi sẽ không phát tiếng cho tới khi bấm gì đó.

## Sáu phép kiểm chứng (Inspector, tính từ dữ liệu thật của lượt hỏi)

| Phép | Đạt khi |
|---|---|
| Hình hiện dần | có mẩu mã đầu tiên trước khi stream xong |
| Mã hợp lệ | parser `@openuidev/react-lang`: 0 lỗi, 0 tham chiếu thiếu, không cắt dở, có root |
| Chỉ dùng thành phần EduKit | mọi `Tên(` nằm trong `edukitJSONSchema().$defs` |
| Bấm trong hình, app nhận sự kiện | Quiz phát `continue_conversation` với `{choice, correct}` |
| Số bước khớp lời giải | số dòng đánh số trong lời = `plan.steps.length` |
| Mã ngắn hơn giao diện | HTML đã dựng ≥ 5 lần số ký tự mã |

## Chạy và QA

- `npm run dev` rồi mở `/studio`. `?mock=1` ép kịch bản mẫu; `?q=Vì sao trời mưa?` tự hỏi khi mở trang.
- `GEMINI_TUTOR_MODEL` (tuỳ chọn) chọn model viết lời + plan; mặc định theo `GEMINI_ILLUSTRATOR_MODEL`.
- Test: `apps/web/test/studio/*` (splitter, kịch bản mẫu, route SSE, đường Gemini giả, phân tích/kiểm chứng, luồng UI end to end).

## Giới hạn đã biết

- Mỗi lượt độc lập, không nhớ hội thoại; phản hồi câu đố là câu mẫu cố định, không do model viết.
- Giao diện Studio cho phụ huynh/giáo viên (chữ nhỏ hơn quy tắc 20 px của luồng bé); hình EduKit bên trong giữ nguyên quy tắc cho trẻ.
