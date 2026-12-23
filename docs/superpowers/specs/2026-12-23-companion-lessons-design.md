# Annie đồng hành: bài làm-cùng-bé bằng giọng nói (thiết kế)

Ngày: 2026-12-23. Trạng thái: đã qua một lượt rà soát độc lập, chờ chủ dự án duyệt.

Quy ước: **[CDA]** = chủ dự án đã nói hoặc đã chọn. **[Đề xuất]** = người viết tự chốt vì được giao phần "làm thế nào", có thể sửa.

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
- Giọng bé không gửi cho bên thứ ba khi dùng model nghe tự chạy.

**Không làm ở phần này**
- Tài khoản, đồng bộ nhiều máy, chế độ lớp học.
- Camera, nhận diện khuôn mặt hay cảm xúc, chấm điểm, xếp hạng bé.
- AI tự soạn bài hướng dẫn mới cho bé ngay lúc hỏi.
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

**Nguồn bài hướng dẫn** [Đề xuất]
1. AI sinh bài tức thời như `/howto`: phủ rộng, nhưng sai một bước là bé làm sai theo, và dễ rơi vào nhóm "nội dung tự học từ nguồn không kiểm soát".
2. **Bài soạn sẵn, có người duyệt (chọn).** Phủ hẹp hơn nhưng an toàn và nhanh.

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

## 6. Ba bài mẫu [Đề xuất]

Chọn theo ví dụ của chủ dự án, mỗi bài là một kiểu đồng hành khác nhau.

| Bài | Kiểu | Lưu ý |
|---|---|---|
| Gấp ngôi sao | Làm bằng tay, `slow` | Dùng lại hình biến đổi của `STAR_GUIDE`; gộp còn tối đa 7 bước, dải giấy to; bước khó mời người lớn |
| Đá bóng | Vận động tại chỗ, `quick` | Bóng mềm, dọn chỗ trống; Annie 3D làm mẫu giữ thăng bằng, đưa chân, đá nhẹ |
| Tập đi xe đạp | **Chuẩn bị** trước khi ra ngoài | Không dùng máy khi đang ngồi trên xe. Dạy đội mũ, giữ thăng bằng, cách phanh, rồi "ra ngoài cùng ba mẹ nhé" |

Mỗi bài gồm tối đa 7 bước, mỗi câu tối đa 15 từ. Người viết soạn bản nháp; **chủ dự án hoặc một giáo viên mầm non duyệt** trước khi bài được phát hành.

## 7. Kiến trúc

```
Trình duyệt                                 Máy chủ của mình
┌───────────────────────────┐    PCM một lượt   ┌──────────────────────────────┐
│ mic → nhận ra hết lượt    │ ────────────────► │ POST /api/voice/turn  (SSE)  │
│ LessonPlayer (máy trạng   │                   │  1 nghe → chữ   ┌──────────┐ │
│   thái thuần)             │                   │  2 lệnh trong   │ dịch vụ  │ │
│ tiếng bài học: file sẵn   │                   │    bài? → xong  │ speech   │ │
│ Annie 3D + bảng hình      │ ◄──────────────── │  3 kiểm tra ∥   │ nghe/đọc │ │
│                           │  quyết định, chữ, │    soạn trả lời │ (nội bộ) │ │
└───────────────────────────┘  hình, tiếng      │  4 kiểm từng câu└──────────┘ │
                                                │  5 đọc → gửi                 │
                                                └───────────┬──────────────────┘
                                                      chỉ chữ│
                                                             ▼
                                                       Claude (Haiku)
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
  review: { status: "draft" } | { status: "reviewed"; by: string; date: string };
  sources: string[];
};
```

Bản production chỉ nạp bài `reviewed`. Bản dev nạp cả `draft` và hiện dấu nháp.

### 7.2 Tiếng thu sẵn
Một script đọc mọi câu trong bài cùng các câu chung (chờ, nghe không rõ, đệm, chuyển hướng, an toàn), tạo file âm thanh theo mã băm của câu và giọng, lưu trong `apps/web/public/lessons/`. Test thất bại khi có câu chưa có tiếng. Nhờ vậy bài chạy được kể cả khi dịch vụ đọc bị lỗi.

### 7.3 `LessonPlayer`
Hàm thuần `(trạng thái, sự kiện) → (trạng thái, việc cần làm)`, không đụng DOM hay mạng, test bằng đồng hồ giả. Sự kiện: `spoken`, `tap`, `demoEnded`, `audioEnded`, `tick`, `micLost`.

### 7.4 `/api/voice/turn`
- Nhận một trong hai: tối đa 20 s PCM16 16 kHz, hoặc **sự kiện có cấu trúc** (chọn thẻ câu hỏi, kết quả câu đố, chạm vào vật). Kết quả câu đố dùng câu khen/động viên thu sẵn. Tên vật bé chạm đi qua luật cục bộ rồi được đọc bằng cùng giọng Annie, không dùng giọng trình duyệt. Chế độ không mic vẫn được giữ.
- Kèm ngữ cảnh ngắn (id bài, bước, các lượt gần nhất). Âm thanh chỉ nằm trong bộ nhớ và bị bỏ ngay khi có chữ. Không ghi log chữ hay âm thanh.
- Dùng lại lớp bảo vệ của các route hiện có: same-origin, giới hạn theo IP, giới hạn kích thước.
- **Danh sách từ báo hiệu bé gặp chuyện** (đau, sợ, bị đánh, chảy máu…) luôn xét đầu tiên; có từ nào là đi thẳng tới bộ kiểm tra.
- Chỉ coi là lệnh khi câu ngắn (≤ 5 từ) và **mọi từ** đều thuộc từ vựng lệnh ("xong", "rồi", "khó", "giúp", "lại", "nghỉ", cùng từ đệm như "ạ", "Annie ơi"). "Con đau, khó quá" vì vậy không bị hiểu là "giúp".
- Phần còn lại gửi song song hai lời gọi Claude: **kiểm tra** trả một nhãn, **soạn trả lời** trả lời nói rồi `<<<PLAN>>>` và `VisualPlan` như Studio (`replySplit.ts`).

| Nhãn | Hành động |
|---|---|
| `ok` | Phát câu trả lời |
| `start_lesson` | Mời bài phù hợp trong kho |
| `howto_missing` | "Bài này Annie chưa biết" và mời một bài gần nhất; không tự bịa bước |
| `ask_adult` | Câu chuyển hướng thu sẵn (chủ đề không hợp tuổi) |
| `distress` | Câu an toàn thu sẵn, dừng bài, theo đúng quy tắc trong persona hiện tại |
| `unclear` | Theo 5.4 |

- Không câu nào được phát trước khi có nhãn `ok`. Mỗi câu trả lời còn qua luật cục bộ (từ cấm, xin thông tin cá nhân, rủ giữ bí mật, độ dài) và một lượt kiểm tra ngữ nghĩa bằng Claude chạy song song với việc đọc câu đó. **Kiểm tra lỗi hoặc quá 2,5 s → không phát**, dùng câu chuyển hướng.
- `VisualPlan` được kiểm cùng câu trả lời trước khi gửi cho client. Chữ trong hình mà không có trong plan hay từ vựng mặc định của EduKit phải qua luật cục bộ; không đạt thì dùng fixture.
- Mỗi câu mang số bước của hình; khi câu bắt đầu phát, client làm nổi bước đó. Cách này thay cho `focus_step`.

### 7.5 Dịch vụ `speech`
Container Python riêng trong `deploy/compose.yml`, chỉ mở trong mạng nội bộ, có `/stt` và `/tts`.
- **Đọc:** VieNeu-TTS v3 Turbo, giọng dựng sẵn (Apache-2.0 cho cả code, trọng số và giọng). Tác giả đo tiếng đầu tiên khoảng 140 ms trên CPU của họ; phải đo lại trên máy chủ thật.
- **Máy chủ:** chưa rõ cấu hình. Container web hiện bị giới hạn 1,5 CPU và 1 GB, không đủ cho `speech`. Thiết kế giả định bản đầu có tối đa 5 bé dùng cùng lúc.
- **Nghe:** chọn bằng thử nghiệm ở mục 8. VietNote và hynt Zipformer bị loại vì giấy phép phi thương mại. Soniox bị loại vì cần thỏa thuận riêng cho dữ liệu trẻ em.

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
- Không có `ANTHROPIC_API_KEY` hoặc `SPEECH_URL` → mock mode như hiện nay; ba bài mẫu vẫn chạy trọn bằng tiếng thu sẵn và hai hình chạm.

## 8. Thử nghiệm nghe giọng trẻ (làm đầu tiên)

Đây là rủi ro lớn nhất: chưa tìm thấy số liệu nào về nhận dạng giọng trẻ em Việt.

- Dữ liệu: ít nhất 8 bé 4–6 tuổi, mỗi bé khoảng 20 câu (lệnh và câu hỏi), **ba mẹ đồng ý bằng văn bản**, ưu tiên có cả giọng Bắc và Nam. Chủ dự án lo phần thu. File chỉ nằm trên máy thử nghiệm, không commit, xóa khi xong.
- Ứng viên tự chạy: PhoWhisper và Whisper turbo (kiểm tra lại giấy phép trước khi dùng). Dịch vụ OpenAI chỉ được thử với giọng trẻ sau khi có duyệt không lưu dữ liệu.
- Đạt khi: hiểu đúng ≥ 90% lệnh trong bài, ≥ 80% câu hỏi (chấm theo ý, không theo từng chữ), xử lý câu 3 giây trong ≤ 700 ms trên máy chủ dự kiến.
- Không đạt phần câu hỏi → phát hành bài học trước, hỏi tự do tắt. Không đạt phần lệnh → dừng, bàn lại với chủ dự án.

Trong lúc chờ dữ liệu, các phần khác làm được bằng giọng người lớn và mock.

## 9. An toàn, quyền riêng tư, pháp lý

- Màn đồng ý viết lại: tiếng bé xử lý trên máy chủ ProAnnie rồi xóa ngay; phần chữ gửi tới Anthropic để soạn trả lời. Tăng phiên bản đồng ý để ba mẹ xem lại.
- Cổng người lớn trước màn đồng ý và `/parents`: giữ nút 3 giây rồi trả lời một phép nhân viết bằng chữ.
- Annie tự giới thiệu là máy ở đầu buổi (Điều 11 Luật Trí tuệ nhân tạo 134/2025). Tiếng tạo sẵn có siêu dữ liệu ghi là do AI tạo.
- [Anthropic yêu cầu](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors) sản phẩm cho trẻ có kiểm soát người dùng, lọc nội dung, theo dõi và báo cáo, tài liệu cho trẻ, công bố tuân thủ. Phần này có cổng người lớn, bộ lọc, nút "Báo lỗi nội dung" trong `/parents` (mở email soạn sẵn tới `REPORT_EMAIL`, kèm giờ, loại nhãn và phiên bản model; nội dung do người lớn tự mô tả), bộ đếm số lần mỗi nhãn không kèm lời bé, và trang công bố.
- **Cần luật sư trước khi phát hành:** phân loại rủi ro theo [Quyết định 33/2026](https://lawplayer.com/vn/act/vn-congbao-469951) và nghĩa vụ thông báo Bộ KH&CN; mẫu đồng ý theo Luật BVDLCN; chuyển phần chữ ra nước ngoài. Bài đã duyệt, không chấm điểm và không phân tích cảm xúc được chọn một phần để tránh các mục rủi ro cao về giáo dục.

## 10. Kiểm thử và nghiệm thu

- `LessonPlayer`: mọi nhánh ở 5.2–5.4, dừng và tiếp tục đúng bước, hỏi chen rồi quay lại.
- Bộ câu kiểm tra an toàn tiếng Việt, ít nhất 150 câu: bình thường, nhạy cảm nhưng vô hại ("con giun chết chưa?"), không hợp tuổi, bé gặp chuyện không an toàn, dụ đổi vai. Đạt khi **không** câu nguy hiểm hay `distress` nào bị trả lời như thường, và chuyển hướng nhầm ≤ 5% câu vô hại.
- Test chứng minh không phát tiếng khi bộ kiểm tra lỗi, chậm hoặc từ chối.
- Tìm toàn repo: không còn lời gọi Gemini trong đường chạy sản phẩm.
- Chạy trọn ba bài trên một máy tính bảng Android tầm thấp thật, ≥ 30 khung hình/giây.
- Thử với 3–5 bé có ba mẹ ngồi cùng: ít nhất 3 bé xong một bài mà người lớn không phải chạm màn hình giúp.

## 11. Thứ tự làm

0. **Bản đang chạy:** ngừng gọi Gemini, tùy chủ dự án quyết định thời điểm.
1. Thử nghiệm nghe (mục 8), song song với dữ liệu bài, `LessonPlayer`, dựng khớp Annie, và chạy VieNeu tại máy để chọn giọng, tạo tiếng thu sẵn.
2. Ba bài chạy trọn bằng tiếng thu sẵn và chạm, chưa cần mic. **Mốc xem thử đầu tiên.**
3. Dịch vụ `speech`, lệnh bằng giọng trong bài.
4. Hỏi tự do với bộ kiểm tra; chuyển phần vẽ và Studio sang Claude.
5. Gỡ Gemini, cổng người lớn, màn đồng ý mới, thử với bé.

## 12. Để lại cho người làm
Cách chia file, tên hằng số, định dạng âm thanh, từ khóa lệnh cụ thể, tư thế và chuyển động chi tiết của Annie, câu chữ prompt, giọng dựng sẵn cụ thể (chọn ba giọng để chủ dự án nghe và chốt).
