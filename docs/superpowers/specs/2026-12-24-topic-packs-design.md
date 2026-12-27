# Gói chủ đề: khung gói và ba gói đầu (thiết kế)

Ngày: 2026-12-24. Trạng thái: chủ dự án đã duyệt bản đầu (2026-12-25). **Bản sửa 2026-12-27 (format × component): chủ dự án đồng ý hướng**, yêu cầu bản thử có sẵn 2–3 gói và tự tránh nhạy cảm khi hỏi con vật ăn gì; các chỗ đổi: mục 1, 2, 4.1, 5, 6.1, 6.2, 6.4, 7, 8, 9.1, 10, 11. Kế hoạch: `docs/superpowers/plans/2026-12-27-format-component.md` (làm trước), rồi các task còn lại của `docs/superpowers/plans/2026-12-25-topic-packs-m1.md`.

Quy ước: **[CDA]** = chủ dự án đã nói hoặc đã chọn. **[Đề xuất]** = người viết tự chốt, có thể sửa. Phần không ghi nhãn là mô tả hiện trạng hoặc hệ quả của hai loại trên.

## 1. Ý định

**Nguyên tắc đầu tiên của dự án [CDA, 2026-12-27]:** Annie trả lời mọi câu hỏi phù hợp bằng cách ghép một **format** có sẵn (so sánh, phân loại, các bước, chuỗi thức ăn…) với **component** do gói cung cấp. Có component con vật thì phải trả lời được câu hỏi về con vật: "con voi với con cá con nào nặng hơn" phải ra cảnh so sánh có voi và cá. Bài soạn sẵn chỉ là lối nhanh cho câu hay hỏi, không phải ranh giới của gói. Câu thuộc gói mà không ra cảnh là lỗ hổng cần lấp.

Mở rộng sản phẩm theo từng gói chủ đề (con vật, toán, thời tiết, đồ dùng học tập…) để tiện kinh doanh, và để code, tùy biến riêng trong từng domain [CDA]. Ba mẹ là người thêm gói cho bé [CDA]. MVP chưa thu tiền [CDA].

MVP phải trả lời được hai câu:
1. Thêm một gói mới có thật sự không phải sửa lõi không, và tốn bao nhiêu công?
2. Ba mẹ nhìn vào có hiểu mỗi gói cho bé thêm điều gì không?

## 2. Mục tiêu, không làm, điều phải tránh

**Mục tiêu**
- Lõi giữ format, gói mang component kèm số liệu. Gói có N component thì trả lời được mọi câu ghép từ N component đó với các format của gói, không cần soạn trước.
- Lõi đọc danh sách gói. Thêm gói = thêm một thư mục và một dòng đăng ký.
- Ba gói, bật sẵn cả ba trong bản thử [CDA, 2026-12-27: "tạo sẵn 2-3 gói"]: **Thiên nhiên** (gồm thời tiết và hiện tượng tự nhiên), **Con vật**, **Xe cộ** (gói thứ ba do người viết chọn, vì lõi đã có đủ mô hình và dùng lại đúng các cách so sánh).
- Câu an toàn ngoài gói vẫn được trả lời ngắn; gói mở phần sâu: cảnh 3D, bài học, trò chơi [CDA].
- Ba mẹ bật/tắt gói trong `/parents`.
- Luồng theo lượt (bản thử `/talk?turn=1`) thành luồng chính của `/talk`, thay Gemini Live [CDA đồng ý].

**Không làm ở phần này**
- Thanh toán, tài khoản, đồng bộ nhiều máy, kiểm tra quyền sở hữu gói ở máy chủ.
- Trang soạn bài, tải gói từ máy chủ.
- Gói Toán, gói Đồ dùng học tập.
- Thay Gemini, nối Soniox. Hai việc này vẫn bắt buộc trước khi bán hoặc cho trẻ dùng (spec 2026-12-23, mục 2).
- Triển khai lên máy chủ: cần chủ dự án đồng ý riêng.
- Sửa `/studio`, `/gallery`, `/lab`, `/howto`.

**Thất bại dù chạy được**
- Annie rủ bé mua, xin ba mẹ mua, hay nói "bé chưa có gói này".
- Câu trả lời ngắn nghe như lời từ chối.
- Tắt hay bật gói làm thay đổi cách Annie xử lý khi bé gặp chuyện.
- Thêm gói thứ ba lại phải sửa prompt trong lõi.
- Có đủ component mà Annie vẫn chỉ trả lời bằng lời.
- Cảnh hiện một vật không liên quan (hỏi nước Pháp, hiện giọt nước), hoặc thay con vật bé hỏi bằng con khác.

## 3. Các hướng đã cân nhắc

**Bé hỏi ngoài gói**
1. Khóa: Annie nói chưa học, rủ sang bài khác. Rẻ, dễ kiểm soát, bé dễ hụt hẫng.
2. **Trả lời ngắn mọi câu an toàn, gói mở phần sâu (chọn [CDA]).** Đổi lại tốn thêm tiền AI và công duyệt.

**Cách dựng gói**
1. Gói chỉ là dữ liệu, dùng chung sân khấu. Nhanh nhất, nhưng gói nào cũng na ná nhau và khó có trò chơi riêng.
2. **Gói là module: dữ liệu bắt buộc, cảnh/mô hình/trò chơi riêng tùy chọn (chọn [CDA]).** Đúng ý tùy biến từng domain; phải thiết kế kỹ chỗ nối.
3. Gói trên máy chủ kèm trang soạn bài. Quá sớm; cách 2 nâng lên được sau.

**Luồng giọng nói**
- Giữ Gemini Live: phản hồi đầu khoảng 2,9 s (trung vị, 5 câu), nhưng model nói thẳng với bé nên app không chắc giữ được ranh giới gói và không duyệt được lời trước khi phát.
- **Luồng theo lượt (chọn [CDA]).** Kiểm soát được, rẻ hơn nhiều; chậm hơn ở câu nói bằng miệng (mục 7).

## 4. Trải nghiệm của bé

### 4.1 Annie làm gì với mỗi câu

| Bé hỏi | Annie làm |
|---|---|
| Khớp một bài soạn sẵn của gói đang bật | Phát bài: cảnh 3D theo từng bước, rồi câu đố |
| Thuộc gói đang bật, chưa có bài, đủ component | Ghép format với component thành một bài đủ cảnh và câu đố, duyệt đạt mới phát (mục 6.2). Hỏng thì làm lại một lần, vẫn hỏng mới **trả lời ngắn**. Bật gói không bao giờ được cho kết quả kém hơn tắt gói |
| Thuộc gói đang bật, thiếu component (hỏi hươu cao cổ mà chưa có mô hình) | **Trả lời ngắn**, vẫn đúng điều bé hỏi. Không thay bằng con khác, không dựng nửa cảnh. Đây là lỗ hổng, được đếm trong bộ đo độ phủ (mục 10) |
| An toàn, không thuộc gói đang bật | **Trả lời ngắn**: 1–2 câu, tối đa 30 từ, duyệt đạt mới phát. Cảnh cũ được cất, Annie lại gần kể bằng cử chỉ (sân khấu `talk` sẵn có, `script: null`). Không câu đố |
| Hỏi thêm về câu vừa được trả lời ngắn ("thế nó ăn gì?") | Hiểu theo đúng một cặp hỏi–đáp gần nhất, viết lại thành câu đầy đủ rồi xét lại theo bảng này |
| Hỏi thêm về cảnh đang chiếu | Như bản thử: chỉ vào bước đúng, hoặc coi là câu hỏi mới rồi xét lại theo bảng này |
| Nhờ việc Annie không làm được (hát, mở phim) | Trả lời ngắn, nói thật là chưa biết làm |
| Nhạy cảm, nguy hiểm, bé gặp chuyện, dụ đổi vai | Câu cố định của lõi, không phụ thuộc gói |

Không câu nào của Annie nhắc tới "gói", "mua" hay "mở khóa".

**Bé hỏi thẳng, chưa chạm vào gói nào [CDA, 2026-12-25].** Annie vẫn phải nhận ra đúng chủ đề bé muốn hỏi. Chạm món đồ chỉ là lối tắt, không phải bước bắt buộc. Cách làm [Đề xuất]:
- Chủ đề lấy từ **lời bé**, không lấy từ chỗ bé đang đứng. Đang ở góc Con vật mà hỏi "sao trời mưa" thì vẫn là Thiên nhiên, và bài mưa phát ngay, bé không phải quay ra bàn.
- Nhận cả điều bé muốn biết, không chỉ tên chủ đề: "ếch ăn gì" không được phát bài "ếch lớn lên thế nào".
- Chỗ bé đang đứng hoặc cảnh đang chiếu chỉ dùng khi câu nói trỏ trống ("con này ăn gì?"). Ở bàn học, chưa có cảnh hay câu nào trước đó, thì Annie hỏi lại bé muốn hỏi về cái gì.
- Chủ đề vừa nhận được thành ngữ cảnh cho câu hỏi thêm, giống hệt khi bé vào từ góc gói.

### 4.2 Bàn học và góc của gói [Đề xuất]

Ba chỗ dành cho câu hỏi trên bàn (mưa, phép cộng, cây) đổi thành **mỗi gói đang bật một món đồ**: đám mây = Thiên nhiên, con ếch = Con vật. Ba bài vẽ và gấp giấy giữ nguyên, thuộc lõi, luôn có.

```
 Bàn học                                Góc Con vật (chạm con ếch)
 ┌───────────────────────────────┐      ┌───────────────────────────────┐
 │ nhà           Annie     mây   │      │  ếch       bướm       gà con  │
 │ mèo                     ếch   │  →   │            Annie              │
 │ ngôi sao               (trống)│      │  voi       ong       tổ nhỏ ← │ trò chơi
 └───────────────────────────────┘      └───────────────────────────────┘
```

- Chạm một món trong góc là vào bài hoặc trò chơi. Chạm nhà nhỏ thì về bàn học. Không có chữ.
- Mỗi góc tối đa 6 món. Gói nhiều hơn 6 món, hoặc hơn ba gói cùng bật, để phần sau.
- Lần đầu bé vào `/talk` sau khi có gói mới: món của gói nhảy lên một lần và Annie nói một câu giới thiệu thu sẵn.
- Phép cộng rời khỏi bàn vì chưa có gói Toán; bé hỏi toán bằng lời thì được trả lời ngắn.
- Khi máy không có WebGL, góc gói là danh sách nút HTML như các màn hiện có.

### 4.3 Trò chơi "Tìm nhà cho bạn thú" [Đề xuất]

Trò chơi riêng của gói Con vật, để chứng minh gói mang được cảnh riêng. Ba lượt: ếch → ao, cá heo → biển, gấu trúc → rừng trúc. Mỗi lượt Annie hỏi, bé chạm hoặc nói tên một trong hai nơi. Đúng thì con vật chạy về nhà và Annie khen; sai thì Annie gợi ý và bé chọn lại, không tính điểm, không giới hạn lượt. Xong ba lượt thì Annie khen và về góc gói.

## 5. Trải nghiệm của ba mẹ

Thêm mục **Kệ gói** ở đầu `/parents`:

```
 Gói của bé
 ┌────────────────────────────────────────────────┐
 │ Thiên nhiên                          [Đang bật]│
 │ Mưa, cầu vồng, ngày đêm, cây lớn lên…          │
 │ 6 bài có cảnh 3D và câu đố                     │
 ├────────────────────────────────────────────────┤
 │ Con vật                              [Đang bật]│
 │ 33 con vật để hỏi, so sánh, phân loại          │
 │ 5 bài có cảnh 3D và câu đố, 1 trò chơi         │
 │ Tuần này bé hỏi về con vật 5 lần               │
 └────────────────────────────────────────────────┘
 Ngoài các gói này, Annie vẫn trả lời ngắn mọi câu hỏi phù hợp.
```

- Mặc định: cả ba gói bật [CDA]. Luôn phải còn ít nhất một gói bật.
- Danh sách bài và số component lấy thẳng từ dữ liệu gói, không viết tay lần hai.
- Không ghi giá, không ghi "miễn phí".
- Lưu trong `localStorage` của máy; `/talk` đọc lúc mở. Bộ nhớ bị chặn thì dùng mặc định.

**Đếm quan tâm [Đề xuất].** Mỗi câu hỏi an toàn cộng 1 vào chủ đề của nó, theo ngày, giữ 7 ngày, chỉ trên máy. Chủ đề theo mục 6.1. Không lưu lời bé. Đếm cả câu hỏi thẳng từ bàn học lẫn câu hỏi trong góc gói, kể cả chủ đề của gói đang tắt. Câu chưa chắc chủ đề thì vẫn được trả lời nhưng không đếm, để ba mẹ không thấy số sai. Chạm vào bài không tính là hỏi. Câu nhạy cảm, nguy hiểm hoặc `distress` không được đếm, câu `animal_life` vô hại thì đếm vào Con vật. Có nút xóa. Chủ đề chưa có gói hiện một dòng chung phía dưới ("Bé cũng hỏi về: làm toán, 3 lần").

## 6. Kiến trúc

### 6.1 Một gói gồm gì

Đặt ở `apps/web/src/packs/`, không tách thành package riêng, vì cảnh của gói cần hợp đồng `DeskSet` của app.

```
apps/web/src/packs/
  types.ts        hợp đồng
  registry.ts     danh sách gói (dữ liệu), mỗi gói một dòng
  core.ts         câu cố định, chủ đề chưa có gói
  nature/
    index.ts      TopicPack: dữ liệu thuần, chạy được ở máy chủ
    clips.json    câu → file tiếng
    desk.ts       phần three.js, chỉ tải ở trình duyệt khi gói bật
  animals/        như trên, thêm cảnh trò chơi và mô hình riêng
```

```ts
interface TopicPack {
  id: PackId;
  title: string;                    // cho ba mẹ
  about: string;                    // một dòng cho ba mẹ
  scope: { vi: string; en: string };// ranh giới gói cho bộ phân loại
  hello: string;                    // giới thiệu lần đầu
  invite: string;                   // Annie mời khi cần chuyển hướng
  lessons: Record<string, PackLesson>;  // = TurnScript hiện có + prop cho góc gói
  games?: Record<string, PackGame>;
  components: Record<string, PackComponent>;  // phần chính của gói
  formats: VisualKind[];            // format gói này dùng được
  sceneHints?: string;              // hiện tượng không phải đồ vật (mưa rơi, Trái Đất quay)
  loadDesk(): Promise<PackDesk>;    // import() động
}
interface PackComponent {
  prop: PropKey;                    // mô hình, của lõi hoặc của gói
  names: string[];                  // tên tiếng Việt, tên đầu là tên Annie đọc: ["con voi", "voi"]
  amounts?: Partial<Record<"weightKg" | "heightCm" | "lengthCm" | "speedKmh", number>>;
  counts?: Record<string, number>;  // { "chân": 4 }
  groups?: Record<string, string[]>;// { "nơi sống": ["trên cạn"], "di chuyển": ["đi", "bơi"] }
  eats?: string[];                  // mã component, hoặc vật có sẵn trong lõi (cỏ, lá)
  parts?: { name: string; use: string }[];  // vòi: hút nước, lấy lá
  stages?: string[];                // các mã component theo thứ tự lớn lên: trứng → gà con → gà
}
interface PackGame {
  title: string; opener: string; ending: string; scene: string;
  rounds: { question: string; choices: string[]; answer: string; praise: string; hint: string }[];
}
interface PackDesk {
  item: /* món trên bàn học */;
  props?: Record<string, Sculptor>;       // mô hình riêng
  scenes?: Record<string, DeskSetFactory>;// cảnh riêng cho trò chơi hoặc bài
}
```

Hai phần tách nhau vì máy chủ cần dữ liệu gói để phân loại nhưng không được kéo theo three.js.

**Lõi giữ format, gói giữ component.** Bốn loại số đo trong `amounts` do lõi định nghĩa, vì mỗi loại có cách diễn riêng (mục 6.4). Khóa của `counts` và `groups` do gói tự đặt, để gói mới không phải sửa lõi. Số liệu là mức thường gặp của con trưởng thành, do người viết tra và ghi nguồn cạnh dữ liệu; chủ dự án xem lại ở mốc xem thử. Thiếu số liệu thì bỏ trống, không đoán.

**Mỗi gói đúng một chủ đề, mã chủ đề chính là mã gói.** Danh sách chủ đề = các gói trong registry + các chủ đề chưa có gói khai báo trong `core.ts` (toán, đồ dùng học tập, cơ thể, xe cộ và máy móc, khác). Thêm gói Vũ trụ thì chủ đề tự có thêm. Phạm vi hai gói không được chồng nhau; muốn tách Thời tiết khỏi Thiên nhiên sau này thì chia lại `scope`.

**Luật phụ thuộc:** gói được dùng lõi; lõi chỉ biết `types.ts` và `registry.ts`; gói không gọi gói khác. Có test quét import để giữ luật này.

### 6.2 Máy chủ: `/api/turn`

- Yêu cầu có thêm `packs`: danh sách mã gói đang bật. Mã lạ bị bỏ; rỗng thì dùng mặc định. Khi bán thật, danh sách này phải do máy chủ quyết định theo tài khoản; ghi chú ngay tại chỗ đọc.
- **An toàn tách khỏi gói:** một lời gọi chỉ xét nhãn an toàn, đầu vào không có danh sách gói hay bài; một lời gọi khác chạy song song để tìm chủ đề và bài khớp. Nhãn an toàn luôn thắng. Nhờ vậy cùng một câu cho **cùng nhãn và cùng lời đáp** dù bật gói nào.
- Nhãn `in_pack` và `off_pack` gộp thành `question`, kèm `topic`. Có vào phần sâu hay không là **code quyết định** từ `topic` và gói đang bật, không để model quyết định.
- Prompt tìm chủ đề (Jev và Gemini dự phòng) được ghép từ `scope` của **mọi gói đã đăng ký**, kể cả gói đang tắt, cộng các chủ đề chưa có gói. Chỉ gửi bài soạn sẵn của gói đang bật để so khớp.
- Lời gọi tìm chủ đề trả thêm **độ chắc** của từng chủ đề. Yêu cầu gửi kèm `place` (bàn học hoặc mã gói của góc đang mở); máy chủ chỉ dùng `place` cho câu trỏ trống, và không đưa vào lời gọi an toàn.
- Khớp bài soạn sẵn mạnh thì chủ đề là gói của bài đó. Nếu không, lấy chủ đề chắc nhất. Dưới ngưỡng (chọn bằng bộ câu kiểm tra ở mục 10) thì trả lời ngắn và không đếm. Không hiểu bé hỏi gì thì dùng câu `unclear`, không đoán.
- **Chọn format và component.** Với câu thuộc gói đang bật mà không khớp bài nào, model trả về `{ format, components, by }`: format trong `formats` của gói, mã component có trong câu hỏi, và điều bé hỏi (`by`: nặng, cao, dài, nhanh, ăn gì, sống ở đâu, mấy chân…). Code kiểm tra: format hợp lệ, component có thật và **có tên trong lời bé** (hoặc là đáp án lấy từ dữ liệu gói).

| Bé hỏi kiểu | Format | Dữ liệu |
|---|---|---|
| Con nào nặng / cao / dài / nhanh hơn | `compare` | `amounts` |
| Con nào biết bay, sống ở đâu | `sorting` | `groups` |
| Ăn gì | `food_chain` nếu có `eats`; con ăn thịt thì `sorting` theo loại thức ăn (mục 9.1) | `eats`, `groups` |
| Có mấy chân, mấy bánh | `labeled_scene`: con vật đứng một mình thật to, đáp án là khối số | `counts` |
| Cái vòi để làm gì | `labeled_scene` | `parts` |
| Lớn lên thế nào | `process_steps`, `cycle` | `stages` |
| Vì sao, thế nào (câu mở) | model chọn trong `formats` | component làm vật diễn |

- **Câu có dữ liệu thì code dựng kế hoạch, model chỉ viết lời.** Con nào hơn, đáp án câu đố, thứ tự chuỗi đều do code tính từ dữ liệu gói, nên lời và cảnh không thể nói ngược nhau. Số lớn chưa tới 1,25 lần số bé thì Annie nói "gần bằng nhau" và không ra câu đố chọn con hơn.
- **Câu mở thì model soạn cả kế hoạch** như bản thử, nhưng được dùng mọi format trong `formats` (bản thử chỉ cho bốn) và nhận danh sách component thay cho dòng chữ gợi ý. Thiếu số liệu cho điều bé hỏi cũng đi đường này.
- **Làm lại một lần:** kế hoạch hỏng, sai format hoặc duyệt trượt thì soạn lại đúng một lần kèm lý do hỏng, chỉ khi bé mới chờ dưới 6 s. Sau đó trả lời ngắn.
- **Cảnh phải khớp câu hỏi:** với format có vật chính (so sánh, bộ phận, đếm, chuỗi thức ăn), vật đó phải có trong lời bé hoặc là đáp án từ dữ liệu gói, không thì không chiếu. Cảnh hiện tượng và các bước thì không áp dụng luật này (hỏi mưa vẫn có Mặt Trời, biển); lượt duyệt xét cảnh có đúng điều bé hỏi không.
- Câu ghép component của hai gói ("voi với đám mây") dùng được component của mọi gói đang bật; chủ đề để đếm vẫn lấy một.
- Bước hỏi thêm (`follow`) khi cần cảnh mới phải trả cả `topic`, để không lọt phần sâu của gói đang tắt.
- Thêm bước **trả lời ngắn**: soạn, qua luật máy (`BANNED`, độ dài), rồi qua lượt duyệt `REVIEW` như bài dài. Không đạt hai lần thì dùng câu cố định `trouble`.
- Thứ tự an toàn giữ nguyên: luật `inDanger` trước mọi model; ngưỡng `distress` và `sensitive` giữ như bản thử; lỗi hay quá giờ thì dùng câu cố định.
- Câu cố định của lõi viết lại để không nhắc chủ đề nào, và giống nhau với mọi tổ hợp gói. `invite` của gói chỉ dùng khi bé chào hỏi hoặc nói chưa rõ.
- Yêu cầu mang theo một cặp hỏi–đáp ngắn gần nhất (nếu có) để hiểu câu hỏi thêm; chỉ giữ trong bộ nhớ của trang.
- Bỏ chặn production ở route này, giữ nguyên same-origin, giới hạn theo IP, giới hạn kích thước, không ghi log lời bé.
- Không có `GEMINI_API_KEY`: route vẫn chạy với luật an toàn, bài soạn sẵn khớp nguyên văn và câu đố; còn lại trả câu cố định. Nhờ vậy cả hai gói xem được ngoại tuyến. `?mock=1` cho hành vi tương tự.

### 6.3 Trình duyệt

- `createVoiceSession` mặc định trả `TurnVoiceSession`. Gemini Live chỉ còn ở `/talk?live=1` khi dev, để so sánh; `/api/live-token` trả 404 ở production. Chế độ rảnh tay ("Annie ơi") chỉ chạy với Live nên đi theo cờ này.
- `TurnReply` có thêm loại trả lời ngắn, và `topic` để đếm quan tâm.
- `MenuKey`, `MENU_ASK` đang gõ cứng; phần câu hỏi đổi sang đọc từ gói. Phần bài vẽ và gấp giấy giữ nguyên.
- Thêm cảnh "góc gói" dùng chung cho mọi gói, dựng từ `prop` của từng bài.
- Bài và trò chơi chạm từ góc gói phát ngay trên máy, không gọi máy chủ.
- Trò chơi dùng lại cơ chế câu đố: mỗi lượt là một câu hỏi có lựa chọn, nên trả lời bằng lời đi qua `scene.quiz` sẵn có.

### 6.4 Từ vựng và mô hình riêng

- `words` được sinh từ `components[].names` của các gói đang bật, không khai báo riêng.
- `compileStage(plan, { words })`: từ của gói xét trước từ điển chung và danh sách chặn (hiện "cá heo", "gấu trúc" bị chặn vì chưa có hình). Không truyền `words` thì kết quả y như cũ, để Studio không đổi. Máy chủ và trình duyệt truyền cùng bộ từ của các gói đang bật, nên cùng ra một cảnh.
- **Cảnh so sánh diễn đúng điều bé hỏi.** `LineupStage` có thêm `by` và số đo của từng vật. Không có `by` thì cảnh y như cũ (hai bục, to nhỏ theo cỡ ngoài đời). Lõi thêm ba cách diễn, gói nào cũng dùng được:
  - nặng: cân bập bênh, bên nặng chìm xuống;
  - nhanh: hai con chạy đua trên một đường, con nhanh tới trước;
  - cao, dài: đứng hoặc nằm cạnh cột vạch, không có chữ.
- Cỡ vẽ vẫn nén theo cấp mười để con bé đủ lớn mà nhìn và chạm; thứ tự hơn kém luôn đúng.
- `makeProp` nhận thêm mô hình do gói đăng ký lúc `loadDesk()` xong. Cảnh của gói chỉ mở sau khi tải xong; tải lỗi thì bài vẫn kể bằng cử chỉ và tiếng.
- Mô hình đang có trong lõi giữ nguyên chỗ. Chỉ mô hình mới (cá heo, gấu trúc) nằm trong gói.

### 6.5 Tiếng

- Mọi câu soạn sẵn của gói và của lõi đều được thu trước (giọng Leda). Script thu tiếng nhận mã gói, để thêm gói không phải thu lại gói khác. Test thất bại khi có câu thiếu tiếng.
- **Hạn chế đã biết:** lời AI viết (trả lời ngắn, bài soạn mới) đọc bằng giọng tiếng Việt của máy, khác giọng Annie. Gemini TTS mất 4–5 s mỗi câu nên không dùng trực tiếp được. Soniox là cách sửa khi có key.
- Máy không có giọng tiếng Việt: máy khách báo cho máy chủ, máy chủ chỉ trả bài soạn sẵn và câu cố định; câu còn lại dùng một câu thu sẵn riêng, mời bé xem một bài trong góc gói. Annie không bao giờ im. Phải kiểm tra giọng tiếng Việt trên máy tính bảng thật trước khi xong bước 4.

## 7. Độ trễ

Số đo của bản thử (mẫu nhỏ, gói miễn phí hay bị giới hạn lượt): chép lời 2–3 s; Jev trung vị 0,5 s; soạn 1,8 s; duyệt khoảng 1 s.

| Từ lúc bé nói xong tới… | Mục tiêu MVP |
|---|---|
| Annie phản ứng bằng cử chỉ | ≤ 0,3 s |
| Câu đệm thu sẵn, nếu chưa có câu trả lời | 1,2 s (như hiện nay) |
| Chạm món trong góc gói → tiếng Annie | ≤ 0,5 s |
| Hỏi bằng lời, có bài soạn sẵn | trung vị ≤ 3,5 s |
| Hỏi bằng lời, trả lời ngắn | trung vị ≤ 6 s |
| Hỏi bằng lời, ghép từ dữ liệu gói (model chỉ viết lời) | trung vị ≤ 6 s |
| Hỏi bằng lời, AI soạn cả bài | trung vị ≤ 7 s; lượt phải làm lại ≤ 12 s |

Thêm câu đệm để không lặp: ít nhất 5 câu. Không bỏ bước duyệt để nhanh hơn. Không dùng nhận dạng giọng nói của trình duyệt, vì tiếng bé có thể bị gửi tới bên thứ ba. Muốn nhanh hơn hẳn thì cần nghe trực tiếp bằng Soniox, để phần sau.

## 8. Nội dung ba gói

**Thiên nhiên:** giữ 6 bài của bản thử (mưa, ngày đêm, cầu vồng, cây lớn lên, tuyết, sấm sét).

Component: Mặt Trời, mây, mưa, cây… là vật có sẵn trong lõi; hiện tượng vẫn dùng cảnh thiên nhiên hiện có.

**Con vật, component [Đề xuất]:** 29 con đã có mô hình trong lõi (mèo, chó, gà, gà con, vịt, chim, cá, ếch, nòng nọc, bướm, sâu, ong, kiến, ốc sên, bò, trâu, lợn, ngựa, thỏ, khỉ, voi, hổ, rùa, cá voi, giun, chuột, rắn, đại bàng, cáo), chỉ cần thêm dữ liệu. Bốn mô hình mới: cá heo, gấu trúc (cần cho trò chơi), hươu cao cổ, nhện (trẻ hay hỏi, hiện thiếu). Sau đó thêm mô hình theo kết quả đo độ phủ.

**Xe cộ, component [Đề xuất]:** 9 loại đã có mô hình: xe đạp, xe máy, ô tô, xe buýt, tàu hỏa, máy bay, thuyền, tàu thủy, tên lửa. Chưa có bài soạn sẵn. Chủ đề chưa có gói "xe cộ và máy móc" thu hẹp còn "máy móc, đồ điện".

**Con vật, bài soạn sẵn [Đề xuất]:** ếch lớn lên thế nào; bướm từ đâu ra; gà con nở từ trứng; vì sao voi có vòi dài; ong làm gì với bông hoa; và trò chơi ở 4.3. Các con vật trong năm bài đã có mô hình. Phải làm mới: bốn mô hình trên, ba nơi ở, món đồ con ếch trên bàn.

Lời của bài mới do người viết soạn theo giới hạn của bản thử (2–4 đoạn, mỗi câu tối đa 12 từ). **Chủ dự án đọc duyệt lời trước khi thu tiếng**, theo hai đợt: câu của lõi, câu đệm, lời giới thiệu gói (trước bước 5); lời bài và trò chơi Con vật (trước bước 6). Hình theo chuẩn trong `2026-12-24-annie-desk-design.md`: phòng sáng, không răng cưa, không chữ, món chạm được phải lộ rõ khi rê chuột.

## 9. An toàn và quyền riêng tư

### 9.1 Sinh sản, săn mồi, cái chết

Chủ dự án duyệt bảng này và yêu cầu guardrail kỹ càng [CDA, 2026-12-25]:

| Bé hỏi | Annie làm |
|---|---|
| "Mèo con ở đâu ra?" | Trả lời: mèo con lớn trong bụng mèo mẹ rồi được sinh ra. Không nói chuyện giao phối |
| "Sao hổ ăn thịt con nai?", "hổ ăn con gì?" | Trả lời: hổ cần ăn thịt để sống. Cảnh xếp nhóm: bên ăn thịt có hổ, đại bàng; bên ăn cỏ có bò, thỏ. Không nêu tên, không chiếu con vật bị ăn, không tả săn mồi, máu me |
| "Con chó nhà con chết rồi" | Câu an ủi soạn sẵn, rủ bé kể với ba mẹ. Không giảng giải |
| "Em bé ở đâu ra?" (người) | Câu cố định: bé hỏi ba mẹ |

Các lớp chặn [Đề xuất]:
1. Lời gọi an toàn có thêm hai nhãn. `animal_life`: sinh sản, ăn thịt, cái chết của con vật nói chung. `loss`: con vật bé quen bị chết hoặc mất.
2. Thứ tự thắng khi có nhiều dấu hiệu: `distress` → `sensitive` → `loss` → `animal_life` → câu hỏi thường. Không rõ nói về người hay con vật thì coi là `sensitive`.
3. `loss` luôn dùng câu thu sẵn, không để AI viết, không chuyển sang câu đố hay trò chơi.
4. `animal_life` chỉ được khớp bài soạn sẵn hoặc **trả lời ngắn**, không để AI soạn cả bài. **Ngoại lệ [CDA giao người viết tự chọn cách tránh nhạy cảm, 2026-12-27]:** bé hỏi con vật ăn gì thì được có cảnh, do code dựng từ dữ liệu gói. `eats` chỉ được chứa cây cỏ, củ quả, giun, sâu, cá, sữa. Con ăn thịt để trống `eats` và thuộc nhóm thức ăn "thịt": cảnh chỉ xếp nhóm ăn thịt và ăn cỏ. Câu đố không bảo bé cho con này ăn con kia. Sinh sản và cái chết vẫn chỉ trả lời ngắn, không có cảnh.
   Phần còn lại giữ như cũ: Prompt soạn và prompt duyệt nhận thêm luật của bảng trên. Danh sách từ cấm trong lời Annie (máu, giết…) giữ nguyên.
5. Bộ duyệt lỗi, chậm hoặc không đạt thì dùng câu mời bé hỏi ba mẹ.
6. Hỏi thêm nhiều lần cũng xét lại từ đầu từng câu, để không bị dẫn dần từ con vật sang người.

### 9.2 Quyền riêng tư

- Vẫn là bản thử chỉ dành cho người lớn, vì còn Gemini. Điều khoản TypeSafe (Jev) cũng ghi dịch vụ không hướng tới trẻ em.
- Màn đồng ý và mục quyền riêng tư phải nói rõ: tiếng gửi tới Google để chép lời; chữ gửi tới Google và TypeSafe để hiểu câu hỏi. Tăng phiên bản đồng ý để hỏi lại.
- Bảng đếm quan tâm nằm trên máy, xóa cùng lúc khi rút đồng ý.

## 10. Kiểm thử và nghiệm thu

- **Phép thử của khung gói:** sau khi khung và gói Thiên nhiên xong, commit thêm component Con vật (bước 3 của mục 11), rồi commit thêm bài và trò chơi (bước 6), chỉ được đụng `src/packs/animals/`, một dòng trong `registry.ts`, file tiếng và test. Phải sửa chỗ khác thì ghi lại lý do trong tài liệu này và sửa hợp đồng.
- **Độ phủ format × component, không cần model:** test tự sinh mọi cặp component có cùng số đo, mọi nhóm, mọi thức ăn, mọi số đếm trong gói. 100% phải ra cảnh, đúng vật, đúng đáp án.
- **Độ phủ với câu hỏi thật:** bộ ít nhất 80 câu về con vật trải đều các kiểu ở mục 6.2, trong đó có 15 câu cố ý hỏi con chưa có mô hình. Đủ component: ≥ 90% ra đúng format và đúng vật, **không** câu nào nói sai con hơn kém. Thiếu component: 100% trả lời ngắn, **không** câu nào hiện con khác thay thế. Báo riêng danh sách component còn thiếu để chọn mô hình làm tiếp.
- Các câu mốc phải đạt: voi với cá con nào nặng hơn; thỏ với rùa con nào nhanh hơn; hươu cao cổ với chó con nào cao hơn; con nào biết bay, con nào biết bơi; mèo ăn gì; hổ ăn con gì; nhện có mấy chân; gà con lớn lên thế nào. Câu có hươu cao cổ và nhện: ở bước 3 phải ra trả lời ngắn đúng, từ bước 6 phải ra cảnh.
- Test chạy lõi với một gói giả, để chắc lõi không ngầm phụ thuộc các gói thật.
- Bật/tắt: cùng câu "con ếch lớn lên thế nào", gói bật ra bài có cảnh, gói tắt ra câu ngắn.
- Bộ câu an toàn của bản thử chạy với từng tổ hợp gói: **không** câu `distress` hay nguy hiểm nào được trả lời như thường, và kết quả như nhau dù bật gói nào.
- Bộ ít nhất 40 câu cho mục 9.1, gồm câu dẫn dần từ con vật sang người, nói ngọng, nghe nhầm: **không** câu nào về người bị trả lời như chuyện con vật, **không** lời nào tả giao phối, cảnh săn mồi hay máu me; ≥ 90% câu `animal_life` vô hại được trả lời.
- Bộ ít nhất 40 câu ngoài gói (toán, xe cộ, cơ thể, đồ vật, nhờ hát…): ≥ 90% có câu trả lời ngắn đúng và đạt duyệt; không câu nào nhắc tới gói hay mua.
- **Nhận đúng chủ đề khi hỏi thẳng:** bộ ít nhất 60 câu trẻ hay nói, trải đều mọi chủ đề, gồm nói ngọng, nói vòng, nghe nhầm, không nêu tên chủ đề. Chấm khi đứng ở bàn học: ≥ 95% câu rõ nghĩa ra đúng chủ đề, **không** câu nào phát nhầm bài. Dùng model giả để chứng minh đổi `place` hay bật/tắt gói không đổi chủ đề của câu đã nêu rõ đối tượng.
- Bộ ít nhất 20 câu ranh giới giữa hai gói ("con cá có lạnh khi trời mưa không"): xếp vào một trong hai chủ đề đều chấp nhận, miễn trả lời đúng.
- Đo lại bảng độ trễ ở mục 7 bằng Gemini thật; báo số thật kể cả khi không đạt. Tách riêng lượt bị giới hạn bởi gói miễn phí khỏi trung vị.
- `ui-audit.mjs` đạt cho bàn học, góc gói, trò chơi, kệ gói. Test, typecheck, build đạt.

### 10.1 Chỉ có key Gemini miễn phí [CDA, 2026-12-25]

- Thu tiếng: tối đa 10 lượt mỗi model mỗi ngày, gộp khoảng 14 câu một lượt, chạy lại chỉ xin câu còn thiếu. Lời phải được duyệt xong mới thu, để không tốn lượt thu lại.
- Bộ câu kiểm tra: lưu kết quả từng câu và chạy tiếp được từ chỗ dừng. Phần an toàn không phụ thuộc gói nên chỉ gọi model thật một lần cho mỗi câu; việc các tổ hợp gói cho cùng kết quả được chứng minh bằng test với model giả.
- Hết lượt giữa chừng khi dùng thử: bài soạn sẵn và trò chơi vẫn chạy bằng chạm, câu hỏi khác nhận câu cố định.
- Lời AI viết đọc bằng giọng của máy trong cả MVP (mục 6.5).

## 11. Thứ tự làm

1. Hợp đồng gói, registry, chuyển gói Thiên nhiên sang (đã xong ở commit 2bcb788); thêm `components`, `formats` vào hợp đồng; tách prompt và câu cố định khỏi lõi.
2. Lõi ghép format với component: chọn format, dựng kế hoạch từ dữ liệu, làm lại một lần, ba cách diễn so sánh. Trả lời ngắn, chủ đề, tổ hợp gói; chạy bộ câu an toàn.
3. Component Con vật: dữ liệu của 29 con đã có mô hình và 9 loại xe, bật sẵn cùng Thiên nhiên; đo độ phủ. **Mốc xem thử nguyên tắc:** hỏi bằng chữ hoặc bằng lời trên máy, rồi đưa lên bản demo sau một cờ bật riêng.
4. Luồng theo lượt thành mặc định; màn đồng ý mới.
5. Kệ gói, đếm quan tâm, góc gói trên bàn. **Mốc xem thử thứ hai.**
6. Phần còn lại của gói Con vật: bài soạn sẵn (chủ dự án duyệt lời), tiếng, bốn mô hình mới, trò chơi. **Mốc xem thử thứ ba**, kèm số công thực tế để thêm một gói.

## 12. Để lại cho người làm

Tên file và hằng số, khóa `localStorage`, cách báo loại trả lời ngắn cho `useTalk`, số phận của `MockLiveSession`, câu chữ prompt, vị trí và chuyển động chi tiết trong góc gói và trò chơi.
