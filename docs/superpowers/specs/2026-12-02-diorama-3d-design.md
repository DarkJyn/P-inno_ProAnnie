# Diorama 3D: hình minh họa diễn lại hiện tượng (thiết kế)

Ngày: 2026-12-02. Trạng thái: người dùng đã duyệt ngày 2026-12-02.

## 1. Ý định

Hình minh họa bên cạnh câu trả lời của Annie hiện là 2D trên một mặt bảng: "Vì sao có mưa" ra 3–4 thẻ icon nối bằng mũi tên. Người dùng muốn phần này "wow", trực quan và giống thật hơn: bé thấy một vùng đất có biển, hơi nước bay lên, mây đầy và xám dần, rồi mưa rơi xuống, khớp với từng câu Annie đang nói.

Vì bé hỏi bất kỳ điều gì và hình do AI sinh tức thời, không thể dựng tay một cảnh cho mỗi chủ đề. Thiết kế này thêm một bộ "lego 3D" để Illustrator tự ghép cảnh.

## 2. Mục tiêu, ngoài phạm vi, điều phải tránh

**Mục tiêu**
- Thêm component EduKit `Diorama`: một sa bàn 3D nhỏ (địa hình + vật thể + hiệu ứng) chạy theo từng bước của plan.
- Annie gọi `focus_step(n)` thì cảnh diễn bước n. Chưa có focus thì cảnh tự diễn lần lượt các bước.
- Illustrator tự chọn `Diorama` khi chủ đề là hiện tượng tự nhiên ghép được từ bộ từ vựng. Không ghép được thì dùng component 2D như hôm nay.
- Câu hỏi "vì sao có mưa" chạy trọn vẹn trên `/talk` và `/studio`, kể cả ở mock mode (không cần API key).

**Ngoài phạm vi (đợt này)**
- Nhóm toán và ngôn ngữ (đếm, tia số, phân số, đồng hồ, ghép vần…) giữ 2D.
- Không dùng file model (GLTF…), không vật lý, không âm thanh mới.
- Không đổi contract `VisualPlan`, không thêm `kind`, không đổi persona của Annie.
- Không viết lại thế giới Annie (`apps/web/src/world`).

**Điều phải tránh**
- Cảnh đẹp nhưng sai khoa học hoặc lệch với lời Annie (bước trên hình khác bước đang nói).
- Máy yếu bị giật, nóng, hoặc trắng hình. Không có WebGL thì bé vẫn phải thấy hình 2D đủ nghĩa.
- Hình tới chậm hơn rõ rệt so với hiện tại.
- Model sinh sai một từ khóa làm hỏng cả hình (rơi về fixture chung chung).

## 3. Các hướng đã cân nhắc

1. **Bộ lego 3D cho AI tự ghép (đã chọn).** Một component với từ vựng địa hình, vật thể, hiệu ứng. Phủ được nhiều chủ đề; độ tinh xảo phụ thuộc bộ lego.
2. **Cảnh dựng tay cho 8–10 chủ đề hay gặp.** Đẹp nhất nhưng chủ đề ngoài danh sách vẫn 2D, và mỗi chủ đề mới là một lần viết code.
3. **Thêm chiều sâu cho component 2D hiện có** (nghiêng, nổi khối, parallax). Rẻ nhất nhưng không diễn lại được hiện tượng.

Người dùng chọn hướng 1 ngày 2026-12-02. Lý do: bé hỏi tự do nên cần thứ AI ghép được; hướng 2 có thể bổ sung sau bằng cách thêm "địa hình" và "hiệu ứng" vào chính bộ lego.

## 4. Thiết kế

Các mục dưới đây là quyết định của người viết thiết kế (người dùng giao phần "làm thế nào"), trừ khi ghi khác.

### 4.1 Component `Diorama` (OpenUI Lang)

```
Diorama(place, steps, loop?, quiz?, things?, title?)
```

| Prop | Kiểu | Ý nghĩa |
|---|---|---|
| `place` | string (khóa địa hình) | Sa bàn nền. |
| `steps` | 2–6 × `{label, picture?, fx?: string[]}` | Cùng số lượng và thứ tự với `plan.steps`. `fx` là các khóa hiệu ứng của bước đó. |
| `loop` | boolean | Vòng tuần hoàn: hết bước cuối quay về bước 1. |
| `quiz` | `{question, answer}` | Câu đố "chạm vào vật": `answer` là khóa một vật trong cảnh (xem 4.7). |
| `things` | tối đa 4 × `{picture, label?}` | Vật thể thêm, đứng trên mặt đất. |
| `title` | string | Như các component khác. |

Ví dụ đích:

```
root = Scene("Vì sao trời mưa?", [rain], "rain")
rain = Diorama("coast", [
  {label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"]},
  {label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"]},
  {label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"]},
  {label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"]}
], true, {question: "Mây được tạo từ gì?", answer: "steam"})
```

**Khoan dung với lỗi của model.** `place` và `fx` khai báo là `string` trong schema (như khóa `picture` hiện nay), danh sách khóa hợp lệ nằm trong mô tả và prompt. Khóa lạ không làm chương trình bị loại:
- `place` lạ → dùng `meadow`.
- `fx` lạ, hoặc không áp dụng được ở địa hình đó → bỏ qua hiệu ứng ấy.
- Bước không có hiệu ứng nào chạy được → `picture` của bước hiện thành một "tấm đứng" (xem 4.3) nảy lên ở vị trí của bước. Nhờ vậy bước nào cũng có thứ để nhìn.

### 4.2 Từ vựng v1

**Địa hình (5)**

| Khóa | Cảnh | Dùng cho |
|---|---|---|
| `coast` | biển, bờ cát, đồng cỏ, núi, sông từ núi ra biển | mưa, vòng tuần hoàn nước, gió, bão, sông |
| `meadow` | đồng cỏ, đồi, vài cây | thời tiết, cầu vồng, mùa, ngày và đêm |
| `garden` | luống đất cắt ngang, thấy cả dưới mặt đất | hạt nảy mầm, rễ, cây lớn lên |
| `pond` | ao cắt ngang, thấy dưới nước, bờ có cỏ | vòng đời ếch, cá, nổi và chìm |
| `space` | Mặt Trời, Trái Đất, Mặt Trăng | ngày và đêm, Trái Đất quay, trăng tròn trăng khuyết |

**Hiệu ứng (tự biết chỗ của mình trong từng địa hình)**

Model chỉ gọi tên hiệu ứng, không đặt tọa độ. Ví dụ `evaporate` ở `coast` bốc lên từ mặt biển, ở `pond` bốc lên từ mặt ao; `rain` rơi từ đám mây, nếu chưa có mây thì mây xuất hiện trước.

- Trời: `sun_shine`, `sunset`, `night` (trăng + sao), `day`
- Nước và thời tiết: `evaporate`, `cloud_form`, `cloud_dark`, `rain`, `snow`, `lightning`, `rainbow`, `wind`, `river_flow`
- Cây: `seed`, `sprout`, `grow`, `bloom`, `fruit`, `leaves_fall`
- Không gian: `earth_spin`, `earth_orbit`, `moon_orbit`
- Ao: `swim` (tấm đứng của bước bơi dưới nước), `float`, `sink` (tấm đứng của bước nổi trên mặt nước hoặc chìm xuống đáy)

Vòng đời con vật (ếch, bướm, gà) không có hiệu ứng riêng: mỗi bước là một tấm đứng thay cho tấm trước, kèm một cú "biến hình" nảy nhẹ. Đây là kết quả mong muốn, không phải tình huống dự phòng.

Bảng "hiệu ứng nào chạy ở địa hình nào" do người xây quyết định và phải được ghi thành dữ liệu (không rải trong code vẽ), để prompt và test cùng đọc một nguồn. Người xây được gộp hoặc đổi tên vài khóa nếu thấy trùng, miễn ví dụ mưa ở 4.1 giữ nguyên.

**Tấm đứng.** Mọi khóa trong thư viện `Picture` hiện có (con vật, đồ vật, người…) dùng được trong sa bàn dưới dạng tấm đất sét dày đứng trên mặt đất, luôn quay mặt về camera. Đây là cách phủ các chủ đề mà bộ khối 3D chưa có (con ếch, con bướm, cái ô…).

### 4.3 Bước và trạng thái cảnh

- Trạng thái cảnh ở bước n là kết quả cộng dồn của bước 1..n: mây hình thành ở bước 3 vẫn còn ở bước 4. Đây là một hàm thuần `(place, steps, n) → mô tả cảnh`, tách khỏi phần vẽ để test được ở Node.
- **Nhóm thay thế.** Một số hiệu ứng loại trừ nhau, cái sau thay cái trước thay vì cộng dồn. Bảng dữ liệu ở 4.2 ghi mỗi hiệu ứng thuộc nhóm nào. Tối thiểu có: nhóm thời điểm trong ngày (`day`, `sun_shine`, `sunset`, `night`), nhóm giai đoạn của cây (`seed` → `sprout` → `grow` → `bloom` → `fruit`), nhóm mưa/tuyết. Người xây thêm nhóm khi thấy hai hiệu ứng cùng lúc là sai khoa học.
- **Tấm đứng của bước thì thay nhau.** Chỉ tấm đứng của bước đang diễn hiện đầy đủ ở vị trí trung tâm; tấm của bước trước thu nhỏ rồi biến mất (trứng → nòng nọc → ếch là một con vật biến đổi, không phải ba con đứng cạnh nhau). Tấm đứng trong `things` thì luôn có mặt.
- Hiệu ứng của bước đang focus thì chuyển động mạnh; kết quả của các bước trước ở trạng thái tĩnh nhẹ.
- `focus == null`: cảnh tự diễn từng bước, mỗi bước khoảng 4 giây, rồi lặp lại (với `loop` thì nối vòng; không thì dừng 2 giây ở bước cuối rồi về đầu).
- `focus == n`: cảnh chuyển tới bước n và ở đó cho tới khi focus đổi.
- Đang stream: địa hình hiện ngay khi đọc được `place`; mỗi bước xuất hiện khi stream tới.
- Camera cố định góc nhìn chéo từ trên xuống, lướt nhẹ về phía chỗ đang diễn. Bé kéo ngón tay thì sa bàn xoay tối đa khoảng ±20° rồi tự trở về.

### 4.4 Chữ và nhãn

Chữ không vẽ trong 3D. Dưới sa bàn là một hàng thẻ bước bằng DOM (số thứ tự, hình nhỏ, nhãn), bước đang diễn được làm nổi theo kiểu v4 hiện có. Bé chạm một thẻ thì cảnh diễn bước đó một lần (không báo cho model). Nếu Annie đang giữ focus ở bước khác thì diễn xong cảnh quay về bước của Annie, và một `focus_step` mới luôn thắng thao tác chạm; nếu không có focus thì cảnh tiếp tục tự diễn từ bước vừa chạm. Trong cảnh chỉ có một huy hiệu số nhỏ ở chỗ đang diễn.

```
┌──────────────────────────────────────────────┐
│  ☁ Vì sao trời mưa?                          │
│ ┌──────────────────────────────────────────┐ │
│ │        ☀            ☁☁ (xám dần)         │ │
│ │                    ╱╱╱ mưa                │ │
│ │   ⋮ ⋮ hơi nước     ▲ núi                  │ │
│ │ ≈≈≈ biển ≈≈≈ ▁▁ bờ ▁▁▁ đồng cỏ ▁▁ sông    │ │
│ └──────────────────────────────────────────┘ │
│  ①Mặt Trời  ②Hơi nước  ③Thành mây  [④Mưa]    │
└──────────────────────────────────────────────┘
```

### 4.5 Kỹ thuật vẽ

- three.js, dựng từ khối cơ bản, cùng chất liệu "đất sét mềm" với thế giới Annie. Thêm `three` vào `packages/edukit`; phần engine nạp động (`import()`) từ trong component để gói EduKit không nặng thêm và test jsdom không chạm three.
- Canvas riêng nằm trong khung hình (không dùng chung canvas toàn màn hình của Annie).
- **Dự phòng 2D.** Không có WebGL, jsdom, mất context, hoặc engine nạp lỗi → `Diorama` vẽ chính các bước đó bằng thẻ 2D hiện có (bố cục như `ProcessSteps`, hoặc như `Cycle` khi `loop`). Trong lúc engine đang nạp cũng hiện bản 2D này để không trắng hình.
- **Mỗi trang tối đa một sa bàn chạy 3D.** `/studio` (nhiều lượt) và `/gallery` (nhiều hình) chỉ cho hình mới nhất hoặc hình đang được xem chạy 3D; các hình còn lại hiện bản 2D. Cơ chế cụ thể do người xây chọn.
- **Ngân sách máy yếu.** Giới hạn tỉ lệ điểm ảnh như thế giới Annie (1.5 trên màn nhỏ), hạt dùng instancing, một nguồn sáng đổ bóng, dừng vòng vẽ khi tab ẩn hoặc sa bàn ra khỏi màn hình, giải phóng tài nguyên khi gỡ. Đích: mượt trên tablet Android tầm trung khi chạy cùng lúc với Annie 3D.
- **Tự hạ chất lượng.** Engine đo tốc độ khung hình trong vài giây đầu và khi đang chạy. Dưới khoảng 24 khung/giây kéo dài thì hạ một bậc: bậc 1 bỏ đổ bóng và giảm nửa số hạt, bậc 2 giảm tỉ lệ điểm ảnh về 1, bậc 3 chuyển sang bản 2D cho hết phiên đó. Người dùng nghiệm thu trên máy tính (trình duyệt desktop); chế độ giả lập CPU chậm 4× của Chrome chỉ dùng để thử cơ chế hạ bậc.
- **Giảm chuyển động** (`prefers-reduced-motion`): không vòng lặp, mỗi bước là một tư thế tĩnh, đổi bước bằng mờ chuyển.

### 4.6 Illustrator và prompt

- `KIND_TO_COMPONENT` giữ nguyên. Thêm một luật: với `process_steps` và `cycle` có từ 2 bước trở lên, nếu chủ đề là hiện tượng tự nhiên diễn được bằng một địa hình và các hiệu ứng trong danh sách thì dùng `Diorama` thay cho component thường; nếu không chắc thì dùng component thường. `labeled_scene` (gọi tên bộ phận, không có bước) giữ 2D trong đợt này.
- Prompt liệt kê địa hình và hiệu ứng (sinh từ cùng bảng dữ liệu ở 4.2) và có ít nhất một ví dụ `Diorama`. Ví dụ `Cycle` vẫn phải còn trong prompt.
- Fixture của `cycle` đổi thành chương trình mưa ở 4.1. Nhờ đó mock mode và trường hợp rơi về fixture đều cho thấy sa bàn.
- Sinh lại `illustratorAssets.generated.ts` theo lệnh trong CLAUDE.md.
- Các bản vá hiện có (`quizAnswerFix`, `retitleRoot`) đi theo schema nên phải tiếp tục chạy đúng với `Diorama`.

### 4.7 Sửa sau khi người dùng xem giai đoạn 1 (2026-12-02)

Người dùng: "các bước không cần ghi text ra như vậy, rất tốn diện tích", "phần quiz nên tích hợp vào mô hình", "vì là trẻ em nên không cần text nhiều". Người dùng chọn cách "chạm vào vật thật" (so với bong bóng đáp án nổi trong cảnh, hoặc kết hợp cả hai).

- **Thẻ bước** (thay 4.4): chỉ còn số + hình, nằm đè ở mép dưới sa bàn; nhãn chữ chỉ còn trong `aria-label`.
- **Câu đố chạm vào vật.** `Diorama` nhận `quiz: {question, answer}`; `answer` là khóa một vật chạm được của địa hình (bảng `DIORAMA_TARGETS`: Mặt Trời, biển, hơi nước, đám mây, mưa, sông, núi, cây, nhà, thuyền). Câu hỏi không hiện chữ: Annie đọc, có nút loa để nghe lại.
  - Sa bàn đánh dấu đáp án và tối đa 3 vật khác đang có mặt bằng vòng sáng nhấp nháy. Bé chạm vào vật: đúng thì vòng xanh bung ra và có pháo giấy, sai thì vòng đỏ lắc rồi tắt và bé chọn lại.
  - Vật gắn với hiệu ứng (Mặt Trời, hơi nước, mây, mưa) chỉ chạm được khi đang có trong cảnh, nên câu đố chỉ mở khi đáp án đã xuất hiện.
  - Kết quả báo về app bằng đúng sự kiện của component `Quiz` (`[Bé chọn: Hơi nước — đúng]`), nên Annie phản hồi như cũ.
  - Không có WebGL: các vật hiện thành thẻ hình không chữ dưới bản 2D.
  - Đáp án của plan không phải vật trong cảnh (hoặc model cho khóa lạ) thì Illustrator dùng thẻ `Quiz` như trước. Đây là giới hạn người dùng đã được báo khi chọn.
- Các quyết định của người viết thiết kế: số vật được đánh dấu (tối đa 4), cách chọn vật gây nhiễu (theo thứ tự cố định của bảng), hình thức vòng sáng, và việc thêm nút ẩn cho bàn phím / trình đọc màn hình.

### 4.8 Giai đoạn 2 đã làm (2026-12-02)

- Đủ 5 địa hình (`coast`, `meadow`, `garden`, `pond`, `space`) và 25 hiệu ứng trong `packages/edukit/src/diorama/vocab.ts`; địa hình mặc định khi khóa lạ là `meadow`.
- Tấm đứng vẽ bằng đúng tranh SVG của thư viện Picture; ở ao, `swim` / `float` / `sink` diễn bằng hình của chính bước đó. Prop `things` hiện thành tấm đứng phụ.
- Nền trời đổi theo ngày / hoàng hôn / đêm; `space` luôn là trời đêm, ánh sáng chỉ từ Mặt Trời.
- Sa bàn chỉ chạy 3D khi đang ở trong màn hình, tối đa 4 cái cùng lúc trên một trang (thay cho "một cái" ở 4.5: Thư viện hình hiện 4 thẻ một màn hình); cái còn lại hiện bản 2D.
- Fixture `process_steps` là sa bàn vườn "Hạt lớn thành cây". Thư viện hình có thêm mục "Sa bàn 3D theo từng địa hình" (9 cảnh mẫu, `DIORAMA_DEMOS`).
- Lời dặn của Annie (`persona.ts`) và prompt của Studio: với hiện tượng tự nhiên, câu đố hỏi về một vật bé thấy trong hình để bé trả lời bằng cách chạm. Đây là thay đổi so với mục 2 ("không đổi persona"), người dùng đồng ý ngày 2026-12-02.
- Chưa làm: huy hiệu số bước trong cảnh 3D; benchmark với Gemini thật; cập nhật `docs/design/design-system.md`.

### 4.9 Tối ưu chi phí và thời gian (duyệt và làm xong 2026-12-02)

**Ý định.** Người dùng: "làm sao mà vẫn hiệu quả ở chi phí và thời gian", "ý tưởng ở đây là có thể tái sử dụng các component nhanh chóng". Tức là AI chỉ nên viết một chương trình thật ngắn để gọi các component dựng sẵn, và mỗi lần vẽ chỉ trả tiền cho phần nó cần.

**Số đo hiện tại** (đếm ký tự, chưa đo với Gemini thật):
- Prompt của Illustrator: 21.286 ký tự cho MỌI lần vẽ (trên `main` là 15.659). Trong đó mô tả 21 component chiếm 9.603, luật và ví dụ khoảng 10.000 (riêng luật Diorama 3.700).
- Chương trình AI phải viết: phép đếm 207 ký tự, sa bàn mưa 420 ký tự.

**Các hướng đã cân nhắc**
1. **Prompt theo `kind` + chương trình Diorama rút gọn (chọn).** Rẻ và nhanh hơn cho mọi lần vẽ, không đổi cách hệ thống chạy.
2. **Mỗi hiệu ứng là một component OpenUI** (`Evaporate()`, `Rain()`…). Đúng kiểu OpenUI nhất và parser kiểm được tên, nhưng thêm khoảng 25 component: prompt và chương trình đều dài hơn, ngược với mục tiêu chi phí.
3. **Thư viện cảnh dựng sẵn + bộ nhớ đệm theo câu hỏi**, không gọi AI để vẽ. Rẻ nhất khi trúng, nhưng hình dễ lệch với các bước Annie tự diễn đạt (điều phải tránh ở mục 2). Để sau, khi đã có số đo thật; hướng 1 là bước đệm cho nó vì chương trình rút gọn không còn chứa lời.

**Thiết kế (hướng 1)**
- **Prompt theo `kind`.** Server đã biết `plan.kind` trước khi gọi AI, nên mỗi kind có prompt riêng: chỉ gồm `Scene`, component của kind đó, `Quiz`, `Picture`, các luật liên quan và 1–2 ví dụ. Luật và từ vựng Diorama chỉ xuất hiện ở `process_steps` và `cycle`. Ước tính: phép toán còn khoảng 8.000 ký tự (giảm khoảng 60%, thấp hơn cả `main`), hiện tượng còn khoảng 12.500 (giảm khoảng 40%). Schema kiểm tra hợp lệ cũng theo kind, nên AI dùng nhầm component của kind khác sẽ bị bắt.
- **Chương trình Diorama rút gọn.** Mỗi bước chỉ còn danh sách hiệu ứng; nhãn lấy từ `plan.steps` (app truyền xuống qua context), hình của thẻ bước lấy từ bảng từ vựng (mỗi hiệu ứng có sẵn một hình và một nhãn tiếng Việt mặc định). Câu đố chỉ còn khóa đáp án; câu hỏi lấy từ `plan.quiz.question`. Ví dụ mưa:
  `rain = Diorama("coast", [["sun_shine"], ["evaporate"], ["cloud_form"], ["cloud_dark", "rain"]], true, "steam")`
  khoảng 150 ký tự cả chương trình thay vì 420. Bước cần tấm đứng viết là khóa hình: `"frog"` hoặc `["tadpole", "swim"]`. Dạng đầy đủ `{label, picture, fx}` vẫn được chấp nhận.
- **Kiểm và sửa ở server thay vì lặng lẽ bỏ qua.** Thêm vào chuỗi `validate` / `patch` sẵn có: số bước của Diorama phải bằng `plan.steps`; khóa địa hình, hiệu ứng, đáp án lạ được ghi nhận (đếm, không ghi nội dung); đáp án câu đố không hợp lệ thì thêm một `Quiz` thường từ `plan.quiz` để bé vẫn có câu đố.
- **Bỏ giả định "một kind một component".** Studio Inspector hiển thị component thật của hình; hình dự phòng khi AI vẽ hỏng một chủ đề `cycle` / `process_steps` là bản 2D dựng từ chính `plan.steps` (đúng chủ đề), không phải sa bàn mưa hay vườn.
- **Đo.** Chạy benchmark sẵn có (`apps/web/bench`) trước và sau: thời gian tới token đầu, thời gian xong hình, số token vào / ra, tỉ lệ rơi về hình dự phòng, tỉ lệ chọn Diorama cho câu hỏi hiện tượng.

**Ngoài phạm vi:** bộ nhớ đệm theo câu hỏi (hướng 3); đổi model; đổi contract `VisualPlan`.

**Kết quả triển khai** (kế hoạch: `docs/superpowers/plans/2026-12-02-diorama-cost-time.md`)
- Prompt mỗi lần vẽ (đếm ký tự): trước 21.286; nay khoảng 7.500–7.900 cho 15 kind không phải hiện tượng (giảm khoảng 64%) và khoảng 11.900 cho `cycle` / `process_steps` (giảm khoảng 44%).
- Chương trình sa bàn mưa AI phải viết: 420 → 152 ký tự.
- Chưa đo với Gemini thật (thời gian tới token đầu, số token, tỉ lệ chọn Diorama): cần người dùng cho phép chạy `apps/web/bench`. Mã benchmark đã chuyển sang prompt theo kind.

**Quyết định khác với đề xuất ban đầu**
- Đáp án câu đố trong sa bàn sai khóa: KHÔNG thêm `Quiz` thường, vì kế hoạch chỉ có đáp án đúng, không có lựa chọn gây nhiễu (server tự bịa lựa chọn thì dễ sai kiến thức). Thay vào đó server thử khớp `plan.quiz.answer` với tên tiếng Việt của một vật đang có trong cảnh rồi sửa khóa; không khớp được thì sa bàn không hiện câu đố (Annie vẫn hỏi bằng lời) và server ghi một dòng đếm.
- Sa bàn lệch số bước so với `plan.steps` bị thay bằng hình 2D dựng từ `plan.steps` (hình của từng bước đoán từ chữ tiếng Việt), thay vì chỉ ghi nhận.
- Hình của thẻ bước lấy từ hiệu ứng đầu của bước; nếu trùng hình thẻ ngay trước thì lấy hiệu ứng kế tiếp.
- Sau lượt rà soát độc lập: (1) hình mẫu của `cycle` / `process_steps` (mock mode, dự phòng khi kế hoạch dưới 2 bước) giữ dạng đầy đủ, vì nó hiện cho kế hoạch khác chủ đề nên phải tự mang nhãn và câu hỏi; chỉ ví dụ trong prompt là dạng rút gọn. (2) Kế hoạch đi kèm đúng hình đang hiện (không phải kế hoạch mới nhất), để hình cũ không mượn nhãn của câu hỏi mới. (3) Khóa đáp án hợp lệ nhưng khác đáp án của kế hoạch cũng được sửa; kế hoạch không có câu đố thì gỡ câu đố AI tự thêm. (4) Bộ đoán hình bỏ qua các chữ đơn dễ nhầm nghĩa ("sao", "hạt", "bóng"...). (5) Prompt theo kind nằm ở file sinh sẵn riêng chỉ server import (`src/server/illustratorByKind.generated.ts`).
- Luật kiểm nằm ở `@proannie/edukit/rules` (module thuần, không React) và được app truyền vào Illustrator, nên gói Illustrator vẫn không phụ thuộc EduKit.

## 5. Thứ tự làm

1. Engine + địa hình `coast` + các hiệu ứng của ví dụ mưa, chạy trọn trên `/talk` ở mock mode, có dự phòng 2D và nối `focus_step`. Bước này đã phải đổi fixture `cycle` (mock mode lấy hình từ fixture) và giữ một ví dụ `Cycle` riêng trong prompt; làm trên nhánh riêng, chưa triển khai. Dừng ở đây để người dùng xem và góp ý về "độ wow" trước khi nhân rộng.
2. Bốn địa hình còn lại, các hiệu ứng còn lại, tấm đứng.
3. Hoàn thiện prompt (danh sách đầy đủ, luật chọn `Diorama`), sinh lại asset, chạy benchmark; giới hạn một sa bàn 3D mỗi trang cho `/studio` và `/gallery`; cập nhật `docs/design/design-system.md`.

## 6. Kiểm chứng

- Test thuần cho hàm trạng thái cảnh và cho việc xử lý khóa lạ.
- Test jsdom: `Diorama` vẽ ra bản 2D đủ bước, đúng bước đang focus.
- Test fixture, prompt, schema và asset sinh sẵn hiện có vẫn qua.
- Xem bằng mắt trên trình duyệt thật: ví dụ mưa trên `/talk` (mock), kiểm cả khi tắt WebGL và khi bật giảm chuyển động.
- Benchmark Gemini thật (`apps/web/bench`, cần API key, người dùng chạy hoặc cho phép chạy): Illustrator chọn `Diorama` cho các câu hỏi hiện tượng, và thời gian tới token đầu không tăng quá khoảng 10%.

## 7. Để người xây quyết định

- Cấu trúc file trong `packages/edukit/src/diorama/`, cách chia engine, địa hình, hiệu ứng.
- Hình dáng cụ thể của từng địa hình và hiệu ứng, bảng màu (trong khuôn khổ token v4).
- Có dùng chung hàm chất liệu với `annieScene.ts` hay chép sang.
- Cơ chế "một sa bàn 3D mỗi trang".
- Thời lượng chính xác của chuyển cảnh.
