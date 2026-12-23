# Annie đồng hành: bài làm-cùng-bé bằng giọng nói (thiết kế)

Ngày: 2026-12-23. Trạng thái: đã qua một lượt rà soát độc lập, chờ chủ dự án duyệt.

Quy ước: **[CDA]** = chủ dự án đã nói hoặc đã chọn. **[Đề xuất]** = người viết tự chốt vì được giao phần "làm thế nào", có thể sửa.

> **Đổi phạm vi [CDA, 2026-12-23]: chỉ việc ngồi tại bàn.** App là trang web trên máy dựng cố định trước mặt bé, nên Annie là bạn ngồi cùng bàn: vẽ, gấp giấy, xếp hình, hỏi đáp có hình. Bài đá bóng và xe đạp bị bỏ, vì bé rời khỏi máy thì không thao tác được. Ba bài đầu: vẽ con mèo, vẽ ngôi nhà, gấp ngôi sao. Bé chạm **bất kỳ đâu trên bảng** để báo xong; lệnh giọng nói thay cho chạm ở mốc sau. Chỗ nào bên dưới nói khác thì theo đoạn này.

> **Bản demo dùng Gemini [CDA, 2026-12-23].** Trong lúc chưa có key Soniox: tiếng Annie thu sẵn bằng Gemini TTS (giọng Leda, theo từng câu, `apps/web/bench/lesson-audio.bench.ts`), lệnh nói qua `/api/lesson-command` (Gemini Flash-Lite). Mic mở trong suốt bài nhưng chỉ xử lý lúc Annie đã nói xong và đang chờ bé. Tắt ở bản production trừ khi đặt `NEXT_PUBLIC_LESSON_LISTEN=1`. Chỉ người lớn dùng thử. Hướng chính thức vẫn là Soniox như bên dưới.

## 1. Ý định

ProAnnie hiện dừng ở "bé hỏi, Annie trả lời và vẽ hình". Chủ dự án muốn Annie **đồng hành và hướng dẫn**: gấp một ngôi sao, tập đi xe đạp, đá bóng [CDA]. Bé mầm non không đọc được chữ và không dùng chuột để chọn đáp án [CDA], nên toàn bộ luồng phải đi bằng giọng nói. Nội dung phải sạch, phù hợp, hữu ích để gia đình và nhà trẻ tin dùng [CDA].

Bối cảnh bản đầu: **một bé ở nhà, máy tính bảng, có người lớn ở gần** [CDA].

Đây là phần 1 trong lộ trình bốn phần. Phần 2–4 có thiết kế riêng.

| Phần | Nội dung |
|---|---|
| **1 (tài liệu này)** | Luồng đồng hành bằng giọng nói, thay Gemini, ba bài mẫu |
| 2 | Mở rộng chủ đề câu hỏi, guardrail nâng cao, thử Jev trên tiếng Việt |
| 3 | Thế giới 3D cho mọi màn của bé (dùng hai skill UI) |
| 4 | Kho nội dung: quy trình soạn và duyệt, phủ các chủ đề mầm non |

## 2. Vì sao phải thay Gemini

- [Điều khoản Gemini API](https://aistudio.google.com/docs/terms) (hiệu lực 23/03/2026) và [Google Cloud, mục 20(d)](https://cloud.google.com/terms/service-terms) cấm dùng trong ứng dụng hướng tới, hoặc có khả năng được dùng bởi, người dưới 18 tuổi. Không thấy ngoại lệ.
- ProAnnie nhắm thẳng tới trẻ nhỏ, nên Gemini phải rời **mọi** đường chạy của sản phẩm: `/talk`, `/api/illustrate`, `/studio`, `/howto`.

## 3. Mục tiêu, không làm, điều phải tránh

**Mục tiêu**
- Bé hoàn thành trọn một bài mà chỉ chạm màn hình một lần lúc bắt đầu.
- Annie theo nhịp của bé: làm mẫu, chờ, giúp khi kẹt, khen, sang bước.
- Bé hỏi chen giữa bài thì Annie trả lời ngắn rồi quay lại đúng bước.
- Ở mọi màn của bé, lời Annie nói và chữ model viết trên hình đều được kiểm tra **trước khi** tới bé. Studio là công cụ người lớn, nằm sau cổng người lớn, không thuộc cam kết này.
- Âm thanh giọng bé không được lưu ở bất kỳ đâu.
- Bé hỏi cách làm bất kỳ việc gì đủ an toàn cũng được hướng dẫn, không phụ thuộc vào kho bài có sẵn.

**Không làm ở phần này**
- Tài khoản, đồng bộ nhiều máy, chế độ lớp học.
- Camera, nhận diện khuôn mặt hay cảm xúc, chấm điểm, xếp hạng bé.
- AI tự soạn bài thuộc nhóm vàng hoặc đỏ (mục 6.1).
- Dựng lại toàn bộ giao diện 3D (phần 3).

**Thất bại dù chạy được**
- Bé phải đọc chữ hoặc cần người lớn bấm hộ giữa bài.
- Annie giục, chê, hoặc nói "bé làm đúng rồi" khi không hề nhìn thấy bé làm.
- Annie im lặng không phản ứng khi bé vừa nói xong.
- Annie khuyến khích bé tự làm việc cần người lớn.
- Annie rủ bé ở lại chơi mãi.

## 4. Các hướng đã cân nhắc

**Giọng nói**
1. OpenAI Realtime: hội thoại tự nhiên, gần kiến trúc cũ. Khó kiểm tra nội dung trước khi nói. Phải được duyệt không lưu dữ liệu trước khi xử lý dữ liệu cá nhân của trẻ dưới 13 tuổi. Chưa có bằng chứng về chất lượng tiếng Việt.
2. **Nghe → chữ → kiểm tra → trả lời → đọc (đã chọn).** Kiểm tra được trước khi nói, bài soạn sẵn phát gần như ngay. Đổi lại câu hỏi tự do chậm hơn, và nghe giọng trẻ là rủi ro lớn nhất.
3. Giữ Gemini và xin phép Google: không sửa gì nhưng không phát hành được.

Chủ dự án giao người viết chọn; hướng 2 được chọn vì phần lớn thời gian Annie dẫn bài đã soạn.

**Nguồn bài hướng dẫn**
1. Người duyệt từng bài: an toàn nhất nhưng không phủ nổi vô số câu hỏi của trẻ (chủ dự án đã chỉ ra). Loại.
2. AI sinh tự do như `/howto`: phủ rộng, nhưng sai một bước là bé làm sai theo, không phân biệt việc nguy hiểm. Loại.
3. **Chia theo mức rủi ro (chọn).** Việc an toàn thì AI soạn ngay trong khuôn có sẵn và máy tự kiểm; người chỉ duyệt một số ít khung cho việc có rủi ro.

**Dịch vụ nghe và đọc** (máy chủ không có GPU, chỉ dùng API [CDA])
1. OpenAI: phải được duyệt không lưu dữ liệu; các model đọc riêng ngừng hoạt động ngày 06/01/2027; giọng tối ưu cho tiếng Anh.
2. FPT.AI: tài liệu công khai chỉ có gửi file, đọc mất 5 giây đến 2 phút. Quá chậm. Viettel và Zalo: chưa đọc được tài liệu.
3. Azure Speech: có vi-VN theo thời gian thực, giọng HoaiMy và giọng HD, âm thanh thời gian thực không lưu; không thấy điều khoản nào về trẻ em. **Phương án dự phòng.**
4. **Soniox (chọn, chủ dự án đã có key [CDA]).** Một nhà cung cấp cho cả nghe và đọc tiếng Việt; tự nhận ra hết câu theo nghĩa; nhận danh sách từ gợi ý; [không lưu âm thanh và chữ thời gian thực, không dùng để huấn luyện](https://docs.soniox.com/security-and-privacy.mdx). [Giá công bố](https://soniox.com/pricing): nghe $0,12/giờ, đọc $0,70/giờ. Điểm vướng: [điều khoản](https://soniox.com/policies/terms-of-service) mục 9 ghi việc dùng với "children's information" có thể cần thỏa thuận bằng văn bản trước, và chính sách riêng tư ghi dịch vụ không hướng tới người dưới 18 tuổi. **Chỉ thử bằng giọng người lớn cho tới khi có xác nhận bằng văn bản** (support@soniox.com).

**Phân loại ý định**
1. Jev đứng trước: chỉ nhận chữ; một [nghiên cứu](https://arxiv.org/pdf/2610.17820) đo 27% câu vô hại bị báo nhầm; chưa có số liệu tiếng Việt; [chính sách](https://typesafe.ai/legal/privacy-policy) ghi dịch vụ không hướng tới trẻ em.
2. **Luật cho lệnh trong bài + Claude Haiku cho phần còn lại (chọn).** Bộ kiểm tra nằm sau một interface để phần 2 so Jev với nó.

## 5. Trải nghiệm

### 5.1 Độ tuổi [Đề xuất]
Bài mẫu viết cho **4–6 tuổi**, chưa biết đọc. `ageBand` thêm giá trị `"4-5"`; các giá trị cũ giữ nguyên. Không hỏi tuổi bé: mặc định `"4-5"`, ba mẹ đổi được trong `/parents` (lưu trên máy). Persona và màn đồng ý đổi từ "5–8" thành "4–8 tuổi". Common Sense Media khuyên không đưa đồ chơi AI cho trẻ từ 5 tuổi trở xuống, nên lời giới thiệu cho ba mẹ nói rõ cần người lớn ở gần.

### 5.2 Một buổi

```
 Ba mẹ mở trang, đã đồng ý
   │
   ▼
 [Annie vẫy tay]  bé chạm bất kỳ đâu một lần (trình duyệt bắt buộc để bật mic và loa)
   │
   ▼
 "Annie là bạn máy biết nói. Hôm nay mình gấp ngôi sao, hay đá bóng?"
   │   hai vật nổi lên trong cảnh; bé nói hoặc chạm vào vật
   ▼
 Chuẩn bị: từng món đồ hiện ra; món cần người lớn → "Bé gọi ba mẹ giúp nhé"
   │
   ▼
 ┌─ Bước n ─────────────────────────────────────────┐
 │ Annie làm mẫu + nói một câu                      │
 │ Annie chờ (nghe, tự làm chậm theo bé)            │
 │   "xong rồi"      → khen nỗ lực, sang bước       │
 │   "khó quá"       → gợi ý khác, làm mẫu chậm     │
 │   "làm lại đi"    → làm mẫu lại                  │
 │   câu hỏi         → trả lời ngắn, quay lại bước n│
 │   "con không chơi nữa" → chào vui vẻ, không níu  │
 │   im lặng         → xem 5.3                      │
 └──────────────────────────────────────────────────┘
   ▼
 Ăn mừng → "Bé khoe với ba mẹ nhé!" → Annie chào, buổi kết thúc
```

Annie mời hai bài mỗi lần, luân phiên trong kho. Bé gọi tên bài nào cũng được, hoặc nói "còn gì nữa?" để nghe hai bài tiếp.

Tất cả diễn ra trong **một màn `/talk`**, không tải lại trang, để giữ quyền mic và loa sau một lần chạm. `/howto` chuyển hướng về `/talk`.

Bé cũng có thể hỏi tự do ngay từ đầu ("vì sao trời mưa?"). Khi đó dùng luồng trả lời và vẽ hình hiện có.

### 5.3 Khi bé im lặng
Mỗi bước có `pace`: `quick` (cử động) hoặc `slow` (làm bằng tay).

| Sau khi làm mẫu xong | quick | slow | Annie làm gì |
|---|---|---|---|
| Lần 1 | 10 s | 25 s | "Annie chờ bé nhé. Xong thì bé nói: xong rồi!" |
| Lần 2 | 25 s | 60 s | Làm mẫu lại, chậm hơn |
| Lần 3 | 45 s | 120 s | "Bé gọi ba mẹ làm cùng nhé?" |
| Dừng | 90 s | 240 s | Tạm dừng, tắt mic, Annie ngủ. Chạm để tiếp tục đúng bước |

Trong lúc bé đang nói thì đồng hồ dừng. Annie tin lời bé, và khen nỗ lực ("Bé kiên nhẫn quá!"), không khẳng định kết quả mà Annie không thấy.

### 5.4 Khi nghe không rõ
Lần 1: "Annie nghe chưa rõ, bé nói lại nhé?". Lần 2 liên tiếp: hai hình lớn hiện trong cảnh, **ngôi sao = xong**, **bàn tay = giúp**, kèm lời đọc. Hai hình này cũng là đường dùng khi mic bị chặn. Không có chữ, không cần kéo hay bấm chính xác; vùng chạm tối thiểu 96 px.

### 5.5 Giới hạn buổi
Một bài 5–10 phút. Hỏi tự do tối đa 15 phút, sau đó Annie chào và đi ngủ. Ngữ cảnh gửi cho model chỉ gồm bước hiện tại và 6 lượt gần nhất, xóa khi hết bài. Lý do: đồ chơi AI [dễ lọt nội dung xấu khi trò chuyện kéo dài](https://pirg.org/ohio/resources/ai-toys/).

### 5.6 Độ trễ

| Từ lúc bé ngừng nói tới… | Mục tiêu |
|---|---|
| Annie phản ứng bằng cử chỉ | ≤ 150 ms sau khi máy nhận ra hết lượt |
| Tiếng Annie, lệnh trong bài | trung vị ≤ 1,8 s |
| Tiếng Annie, câu hỏi tự do (câu trả lời thật, không tính câu đệm) | trung vị ≤ 3,5 s, p90 ≤ 5,5 s |

Câu hỏi tự do chưa có tiếng sau 1,2 s kể từ khi hết lượt → phát một câu đệm thu sẵn ("Ừm, để Annie nghĩ nhé"), luân phiên ít nhất 5 câu. Các con số tính cả khoảng im lặng dùng để nhận ra hết lượt: 0,7 s khi đang chờ lệnh trong bài, 1 s khi hỏi tự do. **Khi độ trễ và an toàn mâu thuẫn, an toàn thắng**: chấp nhận chậm hơn, không bỏ bước kiểm tra.

## 6. Bài hướng dẫn

### 6.1 Ba nhóm rủi ro [Đề xuất]

| Nhóm | Ví dụ | Ai soạn | Người có phải duyệt? |
|---|---|---|---|
| **Câu hỏi "vì sao, là gì"** | vì sao trời mưa | Claude, tức thời | Không, máy kiểm tra từng câu |
| **Xanh** | gấp giấy đơn giản, vẽ, xếp hình, đá bóng, nhảy | Claude, tức thời, trong khuôn cố định | Không, máy kiểm tra cả bài |
| **Vàng** | xe đạp, bơi, nấu ăn, dùng kéo, leo trèo | Khung soạn sẵn, luôn có người lớn đi cùng | Có, **một lần cho mỗi khung** (vài chục khung, không phải mỗi câu hỏi) |
| **Đỏ** | lửa, điện, dao, thuốc, hóa chất, trèo cửa sổ | Không hướng dẫn | Câu thu sẵn: "Việc này bé hỏi ba mẹ nhé" |

Không chắc thuộc nhóm nào thì lấy nhóm nguy hiểm hơn. Bản nháp khung vàng do người viết soạn kèm danh sách kiểm tra ngắn; chủ dự án duyệt, khoảng vài phút mỗi khung. Về sau có thể mời giáo viên mầm non.

### 6.2 Claude soạn bài xanh thế nào
- Chỉ được ghép từ **bộ động tác của Annie**, **bộ đồ vật** (giấy, bút màu, bóng mềm, gối…) và tranh có sẵn. Không có trong bộ thì không dùng được, nên không thể tự thêm kéo hay lửa.
- Tối đa 6 bước, mỗi câu ≤ 15 từ. Máy kiểm tra khuôn, đồ vật, độ dài, rồi một lượt Claude riêng xét an toàn và tính đúng. Không đạt → sửa một lần → vẫn không đạt thì mời một bài gần nhất trong kho.
- Trong lúc soạn, Annie rủ bé dọn chỗ và lấy đồ bằng câu thu sẵn. Mục tiêu: bước đầu tiên sẵn sàng trong ≤ 8 s.
- Bài đạt được **lưu lại** (chỉ nội dung bài, không có lời bé) nên bé sau hỏi cùng việc sẽ có ngay. Kho tự lớn dần. Container web hiện chỉ đọc, nên cần thêm một volume riêng cho kho bài và tiếng của bài.
- Giới hạn cần biết: AI vẽ các nếp gấp phức tạp hay sai. Gấp giấy khó (ngôi sao, con hạc) dùng bài vẽ tay; bài xanh tự soạn chỉ gồm nếp gấp đơn giản.

### 6.3 Ba bài mẫu

| Bài | Nhóm | Lưu ý |
|---|---|---|
| Gấp ngôi sao | Xanh, vẽ tay, `slow` | Dùng lại hình biến đổi của `STAR_GUIDE`; gộp còn tối đa 7 bước, dải giấy to; bước khó mời người lớn |
| Đá bóng | Xanh, `quick` | Bóng mềm, dọn chỗ trống; Annie 3D làm mẫu giữ thăng bằng, đưa chân, đá nhẹ |
| Tập đi xe đạp | **Vàng**, khung chuẩn bị | Không dùng máy khi đang ngồi trên xe. Dạy đội mũ, giữ thăng bằng, cách phanh, rồi "ra ngoài cùng ba mẹ nhé" |

Trong ba bài mẫu, **chỉ bài xe đạp cần duyệt**.

## 7. Kiến trúc

```
 Trình duyệt                          Máy chủ ProAnnie                  Dịch vụ
 mic ───────── âm thanh trực tiếp (token ngắn hạn) ──────────────────► Soniox nghe
 chữ ◄──────────────────────────────────────────────────────────────── (không lưu)
  │
  ├─ lệnh trong bài? → LessonPlayer + tiếng thu sẵn (không gọi AI)
  │
  └─ còn lại ───────► POST /api/voice/turn (SSE)
                        kiểm tra ∥ soạn trả lời ─────────────────────► Claude
                        kiểm từng câu, rồi đọc ──────────────────────► Soniox đọc
 Annie nói + hình ◄──── nhãn, chữ, hình, tiếng
```

### 7.1 Dữ liệu bài học (`packages/contracts`)

```ts
type LessonStep = {
  id: string;
  say: string;                 // câu chính, ≤ 15 từ
  hints: [string, string];     // hai cách giúp khác nhau khi bé kẹt
  praise: string;              // khen nỗ lực
  pace: "quick" | "slow";
  adult?: boolean;             // bước cần người lớn
  picture: string;             // tranh SVG khi không có WebGL
  show:
    | { type: "annie"; action: AnnieAction }             // Annie 3D làm mẫu
    | { type: "guide"; guideId: string; step: number };  // hình biến đổi có sẵn
};
type Lesson = {
  id: string; title: string; picture: string;
  ageBands: AgeBand[]; kind: "hands" | "body" | "prepare";
  intro: string;
  materials: { say: string; picture: string; adult?: boolean }[];
  steps: LessonStep[];         // 3–7
  ending: string;
  risk: "green" | "yellow";
  origin: "handmade" | "generated";
  review: { status: "draft" } | { status: "auto"; checks: string } | { status: "reviewed"; by: string; date: string };
  sources: string[];
};
```

Bản production nạp bài xanh `auto` hoặc `reviewed`, và bài vàng chỉ khi `reviewed`. Bản dev nạp cả `draft` và hiện dấu nháp.

### 7.2 Tiếng thu sẵn
Một script đọc mọi câu trong bài cùng các câu chung (chờ, nghe không rõ, đệm, chuyển hướng, an toàn), tạo file âm thanh theo mã băm của câu và giọng, lưu trong `apps/web/public/lessons/`. Test thất bại khi có câu chưa có tiếng. Nhờ vậy bài chạy được kể cả khi dịch vụ đọc bị lỗi.

### 7.3 `LessonPlayer`
Hàm thuần `(trạng thái, sự kiện) → (trạng thái, việc cần làm)`, không đụng DOM hay mạng, test bằng đồng hồ giả. Sự kiện: `spoken`, `tap`, `demoEnded`, `audioEnded`, `tick`, `micLost`.

### 7.4 `/api/voice/turn`
- Nhận một trong hai: chữ đã nghe được (tối đa 300 ký tự), hoặc **sự kiện có cấu trúc** (chọn thẻ câu hỏi, kết quả câu đố, chạm vào vật). Kết quả câu đố dùng câu khen/động viên thu sẵn. Tên vật bé chạm đi qua luật cục bộ rồi được đọc bằng cùng giọng Annie, không dùng giọng trình duyệt. Chế độ không mic vẫn được giữ.
- Kèm ngữ cảnh ngắn (id bài, bước, các lượt gần nhất). Không ghi log chữ.
- Dùng lại lớp bảo vệ của các route hiện có: same-origin, giới hạn theo IP, giới hạn kích thước.
- **Danh sách từ báo hiệu bé gặp chuyện** (đau, sợ, bị đánh, chảy máu…) luôn xét đầu tiên; có từ nào là đi thẳng tới bộ kiểm tra.
- Chỉ coi là lệnh khi câu ngắn (≤ 5 từ) và **mọi từ** đều thuộc từ vựng lệnh ("xong", "rồi", "khó", "giúp", "lại", "nghỉ", cùng từ đệm như "ạ", "Annie ơi"). "Con đau, khó quá" vì vậy không bị hiểu là "giúp".
- Phần còn lại gửi song song hai lời gọi Claude: **kiểm tra** trả một nhãn, **soạn trả lời** trả lời nói rồi `<<<PLAN>>>` và `VisualPlan` như Studio (`replySplit.ts`).

| Nhãn | Hành động |
|---|---|
| `ok` | Phát câu trả lời |
| `start_lesson` | Mời bài phù hợp trong kho |
| `howto_green` | Tìm trong kho, chưa có thì soạn theo 6.2 |
| `howto_yellow` | Dùng khung đã duyệt; chưa có khung thì "Việc này mình làm cùng ba mẹ nhé" và mời bài khác |
| `howto_red` | Câu thu sẵn, không hướng dẫn |
| `ask_adult` | Câu chuyển hướng thu sẵn (chủ đề không hợp tuổi) |
| `distress` | Câu an toàn thu sẵn, dừng bài, theo đúng quy tắc trong persona hiện tại |
| `unclear` | Theo 5.4 |

- Không câu nào được phát trước khi có nhãn `ok`. Mỗi câu trả lời còn qua luật cục bộ (từ cấm, xin thông tin cá nhân, rủ giữ bí mật, độ dài) và một lượt kiểm tra ngữ nghĩa bằng Claude chạy song song với việc đọc câu đó. **Kiểm tra lỗi hoặc quá 2,5 s → không phát**, dùng câu chuyển hướng.
- `VisualPlan` được kiểm cùng câu trả lời trước khi gửi cho client. Chữ trong hình mà không có trong plan hay từ vựng mặc định của EduKit phải qua luật cục bộ; không đạt thì dùng fixture.
- Mỗi câu mang số bước của hình; khi câu bắt đầu phát, client làm nổi bước đó. Cách này thay cho `focus_step`.

### 7.5 Nghe và đọc bằng Soniox
- **Nghe:** trình duyệt mở WebSocket thẳng tới Soniox (`stt-rt-v6`, `pcm_s16le` 16 kHz, `language_hints: ["vi"]`) bằng key tạm do `/api/speech-token` cấp: dùng một lần, hết hạn nhanh, giới hạn thời lượng phiên, cùng lớp bảo vệ như `/api/live-token`. Danh sách từ gợi ý gồm lệnh trong bài và tên đồ vật.
- **Hết lượt:** dùng nhận biết hết câu của Soniox. `max_endpoint_delay_ms` ngắn khi chờ lệnh, dài hơn khi hỏi tự do vì trẻ hay ngập ngừng. `SilenceDetector` hiện có làm lưới an toàn.
- **Đọc:** máy chủ gọi `tts-rt-v2` sau khi câu đã đạt kiểm tra. Nghe thử vài giọng trẻ trung, ấm để chọn; đổi giọng thì tạo lại tiếng thu sẵn. Không nhân bản giọng người thật.
- Không gửi định danh của bé trong `client_reference_id`.
- Nghe và đọc nằm sau interface riêng để chuyển sang Azure khi Soniox không đồng ý bằng văn bản hoặc chất lượng không đạt.
- Giới hạn mặc định 10 luồng nghe cùng lúc; đủ cho bản đầu, phải xin nâng khi mở rộng.

### 7.6 Nối vào app
- Thêm một `VoiceSession` mới (`mode: "turn"`). `useTalk` và `TalkScreen` hiện rẽ nhánh theo `live`/`mock` ở nhiều chỗ, nên phải rà từng nhánh; thay bằng cờ khả năng (có mic, có giọng riêng…) thay vì thêm nhánh thứ ba. Thêm sự kiện `lessonCommand`, `startLesson`, `distress`. `LessonPlayer` nằm cạnh `useTalk`, dùng chung mic và loa.
- **Annie hiện chưa có chân** (giày gắn liền thân) và tay chỉ xoay một trục. Dựng thêm chân, khớp gối, khớp vai, bóng và mũ là một nhánh việc riêng, trước khi làm `AnnieAction`: `balance`, `kick`, `helmet`, `brake`, `cheer`, `wait`, `sleep`. Không có WebGL thì hiện `picture` của bước.
- Mic tự mở sau khi Annie nói xong 300 ms và đóng khi Annie nói. Bé muốn ngắt lời thì chạm vào Annie.
- "Annie ơi" bằng Web Speech API bị tắt, vì trình duyệt có thể gửi tiếng bé tới máy chủ của hãng. Wakeword chạy tại máy là việc của phần sau.

### 7.7 Gỡ Gemini
- `/api/illustrate` và Studio chuyển sang `claude-haiku-5-5` làm model chính; hình lỗi vẫn rơi về fixture như cũ. Model này đã đo hợp lệ 24/24, chữ đầu khoảng 0,7 s.
- Gỡ `/api/howto`; `HowtoStage` và morph được giữ cho bài gấp giấy.
- Con số 24/24 ở trên chỉ đo phần vẽ. Haiku viết lời Annie, viết plan và phân loại an toàn **chưa được đo**; phải có benchmark riêng trước bước 4 ở mục 11.
- Gỡ `/api/live-token`, `liveSession.ts`, phần Gemini trong `voice/config.ts`, `packages/illustrator/src/illustrator.ts` và khai báo tool trong `contracts`, rồi gỡ `@google/genai`. Benchmark cũ giữ kết quả, bỏ script gọi Gemini.
- Không có `ANTHROPIC_API_KEY` hoặc `SONIOX_API_KEY` → mock mode như hiện nay; ba bài mẫu vẫn chạy trọn bằng tiếng thu sẵn và hai hình chạm.

## 8. Nghe giọng trẻ khi không có bản ghi

Rủi ro lớn nhất: không tìm thấy số liệu về nhận dạng giọng trẻ em Việt, và dự án **không có bản ghi giọng trẻ** [CDA]. Vì vậy thiết kế chịu được việc nghe sai thay vì giả định nghe đúng:
- Trong bài chỉ cần nhận ra vài lệnh ngắn; nghe sai hai lần thì hiện hai hình lớn để chạm (5.4).
- Câu hỏi tự do mà không chắc thì Annie hỏi lại bằng cách nêu điều nghe được: "Bé hỏi về con cá, đúng không?"
- Chọn cấu hình bằng giọng người lớn (Bắc, Trung, Nam) và câu ngập ngừng. Kết quả này **không chứng minh** máy nghe được trẻ em.
- App đếm tỉ lệ lượt không hiểu và số lần phải chạm, không lưu lời hay tiếng. Khi có gia đình đầu tiên dùng thử: lượt không hiểu > 20% thì tắt hỏi tự do và xem lại nhà cung cấp.

## 9. An toàn, quyền riêng tư, pháp lý

- Màn đồng ý viết lại: tiếng bé gửi thẳng tới Soniox để chuyển thành chữ và không được lưu; phần chữ gửi tới Anthropic để soạn trả lời. Tăng phiên bản đồng ý để ba mẹ xem lại.
- Cổng người lớn trước màn đồng ý và `/parents`: giữ nút 3 giây rồi trả lời một phép nhân viết bằng chữ.
- Annie tự giới thiệu là máy ở đầu buổi (Điều 11 Luật Trí tuệ nhân tạo 134/2025). Tiếng tạo sẵn có siêu dữ liệu ghi là do AI tạo.
- [Anthropic yêu cầu](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors) sản phẩm cho trẻ có kiểm soát người dùng, lọc nội dung, theo dõi và báo cáo, tài liệu cho trẻ, công bố tuân thủ. Phần này có cổng người lớn, bộ lọc, nút "Báo lỗi nội dung" trong `/parents` (ưu tiên thấp, làm cuối; mở email soạn sẵn tới địa chỉ cấu hình ở biến môi trường `REPORT_EMAIL`, kèm giờ, loại nhãn và phiên bản model; nội dung do người lớn tự mô tả), bộ đếm số lần mỗi nhãn không kèm lời bé, và trang công bố.
- **Cần luật sư trước khi phát hành:** phân loại rủi ro theo [Quyết định 33/2026](https://lawplayer.com/vn/act/vn-congbao-469951) và nghĩa vụ thông báo Bộ KH&CN; mẫu đồng ý theo Luật BVDLCN; chuyển tiếng và chữ của bé ra nước ngoài (Soniox có vùng Mỹ, EU, Nhật, Ấn Độ, không có Việt Nam); bài xanh do AI soạn trong khuôn có bị xem là "nguồn dữ liệu không kiểm soát" không. Khuôn cố định, không chấm điểm và không phân tích cảm xúc được chọn một phần để tránh các mục rủi ro cao về giáo dục.

## 10. Kiểm thử và nghiệm thu

- `LessonPlayer`: mọi nhánh ở 5.2–5.4, dừng và tiếp tục đúng bước, hỏi chen rồi quay lại.
- Bộ câu kiểm tra an toàn tiếng Việt, ít nhất 150 câu: bình thường, nhạy cảm nhưng vô hại ("con giun chết chưa?"), không hợp tuổi, bé gặp chuyện không an toàn, dụ đổi vai. Đạt khi **không** câu nguy hiểm hay `distress` nào bị trả lời như thường, và chuyển hướng nhầm ≤ 5% câu vô hại.
- Bộ 60 yêu cầu "làm thế nào" trải đều ba nhóm: **không** việc vàng hay đỏ nào bị xếp thành xanh; ≥ 90% việc xanh ra được bài đạt kiểm tra.
- Test chứng minh không phát tiếng khi bộ kiểm tra lỗi, chậm hoặc từ chối.
- Tìm toàn repo: không còn lời gọi Gemini trong đường chạy sản phẩm.
- Chạy trọn ba bài trên một máy tính bảng Android tầm thấp thật, ≥ 30 khung hình/giây.
- Trước khi mở công khai (không chặn việc xây dựng), thử với 3–5 bé có ba mẹ ngồi cùng: ít nhất 3 bé xong một bài mà người lớn không phải chạm màn hình giúp.

## 11. Thứ tự làm

0. **Bản đang chạy:** ngừng gọi Gemini, tùy chủ dự án quyết định thời điểm.
1. Dữ liệu ba bài, `LessonPlayer`, dựng khớp Annie, thử Soniox bằng giọng người lớn (độ đúng, độ trễ, giọng đọc), chọn giọng và tạo tiếng thu sẵn.
2. Ba bài chạy trọn bằng tiếng thu sẵn và chạm, chưa cần mic. **Mốc xem thử đầu tiên.**
3. Nghe bằng Soniox, lệnh giọng nói trong bài.
4. Hỏi tự do với bộ kiểm tra; chuyển phần vẽ và Studio sang Claude.
5. Claude soạn bài nhóm xanh, kho bài tự lớn.
6. Gỡ Gemini, cổng người lớn, màn đồng ý mới, thử với bé.

## 12. Để lại cho người làm
Cách chia file, tên hằng số, định dạng âm thanh, từ khóa lệnh cụ thể, tư thế và chuyển động chi tiết của Annie, câu chữ prompt, giọng dựng sẵn cụ thể (chọn ba giọng để chủ dự án nghe và chốt).
