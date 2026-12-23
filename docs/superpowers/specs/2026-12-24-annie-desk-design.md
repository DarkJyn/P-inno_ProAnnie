# Bàn học của Annie: thiết kế giao diện 3D mới

## Vì sao
Chủ dự án (24/12/2026): giao diện cũ xấu, chữ chèn và đè nhau, quá nhiều icon ("AI slop"); cần đơn giản, chỉn chu, WOW, dựng bằng three.js, không răng cưa, không lẹm viền; được bỏ OpenUI nếu cần nhưng phải rẻ.
Bé 4–8 tuổi phần lớn chưa biết đọc. Một máy tính bảng dựng trên bàn, người lớn ở gần.

## Các hướng đã dựng mẫu và chấm trên ảnh thật (thang 10)
| Mẫu | UX trẻ em | Mỹ thuật | Kỹ sư + ba mẹ |
|---|---|---|---|
| **Bàn học (chọn)** | 8 | 7,3 | 8,3 |
| Nhà búp bê | 7 | 7,6 | 5,8 |
| Sách nổi | 6 | 6,1 | 8 |

Ảnh: `docs/design/desk/mau-*.jpg`. Ghép thêm: cảnh tối đi khi nghe, khối số có màu và chấm kiểu xúc xắc, Annie to hơn (nhà búp bê); vòng giấy dày chạy theo dây, bút vẽ dở, khung máy quay tự khớp (sách nổi).

## Nguyên tắc
1. **Đồ vật là giao diện.** Không thẻ trắng, không icon phẳng, không nút dán trên cảnh ở màn của bé.
2. **Một chỗ chữ:** câu Annie đang nói, khắc trên mép bàn dưới cùng, tối đa 2 dòng. Không tiêu đề, không nhãn trạng thái, không nhãn vật.
3. **Bốn vật điều khiển, mỗi vật một nghĩa ở mọi cảnh:** cốc giấy có dây = nói với Annie / xin giúp; chuông đồng = xong rồi (chỉ có trong bài làm); nhà nhỏ = về bàn; chìa khóa = ba mẹ (giữ 1 giây).
4. **Mỗi lúc một thứ chuyển động** dẫn mắt bé. Lượt của bé: cảnh dịu tối, cốc sáng. Annie nói: cốc tắt.
5. **Dạy đúng:** mưa có mặt trời thật, nước bay lên thấy rõ, mây lớn và sẫm dần rồi mới mưa. Lời và màu phải khớp.
6. **Mọi cú chạm có phản hồi nhìn thấy trong 100 ms.** Chọn sai: lắc nhẹ, Annie đếm lại; không dấu X, không còi.

## Chuẩn hình ảnh bắt buộc (soi ảnh phóng 3 lần)
- Khối hữu cơ (tóc, mây, tán cây) hàn thành một lưới liền; không thấy đường cắt giữa hai khối.
- Chân tóc và mái là đường cong mượt, không răng cưa; vai liền thân áo.
- Mọi cạnh có vát. Không lông alpha-cutoff, không z-fighting, không bóng đổ có sọc.
- MSAA luôn bật; DPR tối đa 2, máy chậm giảm bóng và hạt trước, giảm DPR sau cùng và không dưới 1,25 (hoặc bằng DPR máy nếu máy thấp hơn).
- Không vật nào bị mép màn hình cắt ngoài ý muốn; vật chạm được cách nhau ít nhất 12 px, vùng chạm ít nhất 64 px.

## Kiến trúc
- `compileStage(plan)` (thuần, trên máy bé) đổi `VisualPlan` → `StageScript`; `/talk` không gọi `/api/illustrate`. Chi tiết và số đo: `docs/research/2026-12-24-stage-script-architecture.md`. Lợi ích: hình lên ngay thay vì đợi 0,7–1,9 giây; bớt khoảng 4–7% tiền mỗi câu. Phần tiết kiệm lớn hơn (bỏ `focus_step`, ước 20%) để bước sau.
- Contract `StageScript`: `packages/edukit/src/stage/types.ts`. Contract cảnh: `apps/web/src/world/desk/types.ts` (React gửi `DeskShot`, nhận `DeskTap`).
- Vật chưa nặn riêng: dựng từ tranh SVG của EduKit thành **mô hình giấy bìa nhiều lớp có độ dày và vát cạnh**, đứng trên đế gỗ. Nhờ vậy cả hơn 130 khóa đều có vật 3D, không cần tấm phẳng.
- `/studio`, `/gallery`, `/lab` giữ OpenUI. Máy không WebGL: Annie SVG, câu nói và nút HTML thường.
- Trợ năng: mỗi vật chạm được có một nút HTML trong suốt trùng vị trí (`onHotspots`), dùng được bằng bàn phím.

## Ngân sách (máy tính bảng tầm trung)
Mỗi khung: tối đa 150 lệnh vẽ, 200k tam giác kể cả bóng; một đèn đổ bóng; không chuỗi hậu kỳ; tối đa một vật kính; giải phóng bộ đồ khi rời cảnh.

## Không làm đợt này
Triển khai, gộp `main`, Soniox, chủ đề mới, bỏ `focus_step`, màn Studio.

## Điều kiện đạt
`node apps/web/scripts/ui-audit.mjs`: 0 chữ đè / cắt / che, 0 nút nhỏ ở màn của bé, ≤ 15 từ mỗi màn của bé, 0 icon phẳng. Ba vai chấm (UX trẻ em, mỹ thuật, kỹ sư) đều từ 8/10 và không còn lỗi chặn. Test, typecheck, build đạt.
