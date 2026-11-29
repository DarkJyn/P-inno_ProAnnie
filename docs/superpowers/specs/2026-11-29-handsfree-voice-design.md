# Voice rảnh tay cho Annie: wakeword + smart turn — Thiết kế

Ngày: 2026-11-29 · Trạng thái: bản nháp chờ duyệt

## 1. Ý định

Hiện nay bé phải bấm nút mic để nói với Annie (bấm để mở lượt, tự gửi khi im 1 s, chạm để ngắt lời).
Mục tiêu: **tự động hoá hoàn toàn, không cần bấm nút** trong lúc dùng bình thường. Bé gọi "Annie ơi" để
đánh thức, sau đó trò chuyện liền mạch; hệ thống tự biết khi nào bé nói xong; bé chen ngang bằng cách
gọi "Annie ơi" lần nữa.

"Nghe hiểu" giữ nguyên nghĩa người dùng chốt: **mô hình nhận thẳng audio, không qua speech-to-text**.
Gemini Live đã làm đúng điều này và được giữ nguyên làm bộ não. Mọi thành phần mới (wakeword, VAD,
smart turn) cũng làm việc trực tiếp trên audio, không cần chữ.

Guardrail nội dung (persona, an toàn) đã có; người dùng không coi việc mic mở liên tục là vấn đề cần
thêm bước đồng ý của phụ huynh.

## 2. Mục tiêu / Không làm / Thất bại dù chạy được

**Mục tiêu**
- Dùng bình thường không chạm vào màn hình: đánh thức, hỏi, hỏi tiếp, chen ngang đều bằng giọng nói.
- Nhận biết hết lượt theo đặc trưng âm thanh (ngữ điệu, ngập ngừng), không chỉ đếm im lặng — trẻ 5–8
  tuổi hay ngừng giữa câu.
- Lúc ngủ: không có audio rời khỏi máy, không mở kết nối Gemini, không tốn token.

**Không làm**
- Không chuyển audio qua server của mình; không thêm bước STT riêng để hiểu ý.
- Không nhận diện người nói, không wakeword nhiều ngôn ngữ, không đổi được tên wakeword.
- Không nghe khi tab bị ẩn hoặc rời trang /talk.
- Không thay đổi Studio (`/studio`) hay pipeline Illustrator.

**Thất bại dù chạy được (anti-goals)**
- Annie tự ngắt lời mình vì nghe tiếng vọng của chính mình (nhất là khi nói "Annie…").
- Audio bị gửi đi lúc đang ngủ.
- Cắt lời bé khi bé đang ngập ngừng.
- Bé vẫn phải bấm nút trong lúc dùng bình thường.
- Máy tính bảng yếu bị giật/ nóng đến mức hình minh hoạ và giọng Annie bị ảnh hưởng.

## 3. Ràng buộc

- Kiến trúc hiện tại: trình duyệt kết nối **thẳng** Gemini Live bằng ephemeral token **dùng một lần**
  (`/api/live-token`), VAD của Gemini **tắt** (`automaticActivityDetection.disabled`), client tự gửi
  `activityStart`/`activityEnd` (`apps/web/src/voice/liveSession.ts`, `config.ts`). Giữ nguyên.
- Trình duyệt bắt buộc một cử chỉ người dùng để mở AudioContext và xin quyền mic → **mỗi lần vào trang
  /talk vẫn cần một cú chạm "Bật Annie"**. Sau cú chạm đó mọi thứ rảnh tay. Đây là giới hạn của nền tảng,
  không phải lựa chọn.
- Mic dùng `echoCancellation/noiseSuppression/autoGainControl` và Annie phát qua `<audio>` để AEC có tín
  hiệu tham chiếu (`capture.ts`, `output.ts`) — giữ nguyên, toàn bộ thiết kế chen ngang dựa vào nó.
- Model Live mặc định `gemini-3.8-live` (cần NON_BLOCKING function calls).
- UI tiếng Việt; Node ≥ 22; Next App Router; test bằng vitest.

## 4. Các hướng đã cân nhắc

**Mở mic khi nào**
- **A. Gọi một lần rồi hội thoại liền mạch (CHỌN).** Ngủ → "Annie ơi" → hội thoại tự do → im lâu → ngủ.
  Bỏ được nút mà tiếng ồn trong nhà không kích hoạt liên tục.
- B. Không wakeword, mic mở suốt trên /talk — bị TV/anh chị kích hoạt, ngủ rồi vẫn phải chạm.
- C. Mỗi câu phải bắt đầu bằng "Annie ơi" — trẻ hay quên, hội thoại gượng.

**Chen ngang khi Annie đang nói**
- **1. Chỉ "Annie ơi" mới ngắt được (CHỌN).** Tiếng vọng/TV gần như không ngắt được; phải lọc lúc Annie
  tự nói "Annie".
- 2. Mọi tiếng nói đều ngắt (bật VAD Gemini) — tự nhiên nhất nhưng dễ tự ngắt vì vọng khi dùng loa ngoài.
- 3. Không ngắt được — ổn định nhưng bé bực và vẫn cần nút chạm.

**Chạy các mô hình ở đâu**
- **1. Toàn bộ trên trình duyệt (CHỌN):** wakeword + Silero VAD + Smart Turn qua onnxruntime-web; client
  vẫn điều khiển lượt. Giữ kiến trúc token kết nối thẳng; lúc ngủ không gửi gì. Đổi lại: tải thêm
  ~10–20 MB mô hình, tốn CPU, phải tự huấn luyện wakeword.
- 2. Wakeword trên máy + VAD Gemini cho hết lượt — ít code, nhưng hết lượt theo im lặng (cắt lời bé) và
  VAD Gemini coi mọi tiếng nói là ngắt lời, mâu thuẫn với lựa chọn chen ngang.
- 3. Server trung gian chạy mô hình — loại: phá kiến trúc token thẳng, thêm độ trễ, chi phí, và audio của
  trẻ đi qua thêm một chặng.

## 5. Thiết kế (phần đã chốt)

### 5.1 Ba mô hình trên máy

| Thành phần | Mô hình | Chạy khi |
|---|---|---|
| Wakeword "Annie ơi" | Mô hình ONNX nhỏ tự huấn luyện (kiểu openWakeWord: dữ liệu TTS tổng hợp + ghi âm thật, có giọng trẻ em) | Ngủ, và khi Annie đang nói/nghĩ |
| VAD | Silero VAD (ONNX) | Đang hội thoại, tới lượt bé |
| Smart turn | Pipecat Smart Turn v3.x (BSD-2, ~8 MB int8, có tiếng Việt, đầu vào là audio ≤ 8 s) | Mỗi khi VAD thấy bé ngừng |

Cả ba nhận cùng dòng PCM16 16 kHz đã có từ `pcm-capture` worklet + `createDownsampler`. Suy luận chạy
trong Web Worker (onnxruntime-web, WASM), không chạy trên main thread. Mô hình phục vụ same-origin từ
`apps/web/public/models/`, chỉ tải khi vào /talk.

### 5.2 Máy trạng thái ngủ/thức (lớp mới, bọc ngoài `VoiceSession`)

```
off ──(chạm "Bật Annie": AudioContext + mic)──▶ asleep
asleep ──(wakeword)──▶ waking ──(WS mở)──▶ conversing
conversing ──(không ai nói IDLE_SLEEP_MS sau khi Annie nói xong)──▶ asleep
bất kỳ ──(tab ẩn / rời trang / lỗi mic)──▶ off
```

- **asleep:** chỉ wakeword chạy. Không token, không WebSocket, không audio gửi đi. Avatar Annie "ngủ".
- **waking:** ngay khi nghe wakeword → tiếng chuông ngắn + avatar thức dậy (che độ trễ kết nối); lấy token
  mới, mở phiên Live. Audio **sau** wakeword được đệm (cơ chế preroll đã có) — nếu bé nói luôn
  "Annie ơi, vì sao trời mưa?" thì phần câu hỏi trở thành lượt đầu tiên. Nếu bé không nói gì thêm trong
  ~1.5 s, Annie chào ngắn (gửi một tin nhắn điều khiển, persona cần thêm luật cho tin nhắn này).
- **conversing:** lượt diễn ra theo 5.3/5.4.
- **về asleep:** đóng phiên Live, chuông nhỏ + avatar ngủ. Không gọi Gemini để nói tạm biệt (tránh tốn
  lượt và tránh `show_visual` thừa).

### 5.3 Hết lượt (smart turn)

Khi tới lượt bé (Annie đã nói xong):
1. Silero VAD báo bắt đầu tiếng nói → gửi `activityStart`, gửi kèm ~300 ms audio đệm trước đó (để không
   mất âm đầu), rồi stream audio.
2. VAD báo ngừng (≥ ~300 ms im) → Smart Turn chấm ≤ 8 s audio cuối của lượt.
   - Xác suất "xong" ≥ ngưỡng → `activityEnd`.
   - Chưa xong → tiếp tục nghe; bé nói lại thì quay lại bước 2 ở lần ngừng tiếp theo.
3. Lưới an toàn: im liên tục ≥ `TURN_HARD_SILENCE_MS` (~3 s) → `activityEnd` dù Smart Turn nói gì;
   lượt dài nhất `CHILD_TURN_MAX_MS` (20 s, như hiện tại).
4. Tín hiệu `waitingForInput` của Gemini vẫn được xử lý như hiện tại (bé chưa nói xong → nghe tiếp).

Tiếng ồn ngắn (VAD < ~250 ms) không mở lượt. Sau khi Annie nói xong có khoảng chờ ngắn (~300 ms) trước
khi VAD được mở lại để đuôi tiếng vọng không bị coi là tiếng bé.

### 5.4 Chen ngang bằng "Annie ơi"

Khi Annie đang nói hoặc đang nghĩ: **không gửi audio mic lên Gemini**, VAD không mở lượt, chỉ wakeword
chạy. Wakeword kích hoạt → `interrupt()` (đã có) → mở lượt bé như 5.3, bỏ phần "Annie ơi" khỏi audio gửi đi
nếu làm được, không thì để nguyên (persona hiểu được).

**Chống tự kích hoạt:** Annie hay tự xưng "Annie". Bỏ qua wakeword nếu bản chép lời output của Annie
(`outputAudioTranscription`, đã bật) có chữ "Annie" trong cửa sổ ~1.5 s quanh thời điểm phát hiện. Kết
hợp với AEC của trình duyệt.

### 5.5 Nút bấm

Nút mic không còn là cách dùng chính nhưng **được giữ làm dự phòng** (wakeword trượt, môi trường ồn, trợ
năng): chạm khi ngủ = đánh thức; chạm khi Annie nói = ngắt lời. Một cờ cấu hình chọn chế độ
`handsfree` | `tap` để quay lại hành vi cũ nếu cần.

### 5.5b Các quyết định nhỏ (người viết tự chốt, có thể sửa)

- **"Annie ơi" còn trong audio gửi lên** (cả lúc đánh thức lẫn lúc chen ngang) là chấp nhận được; không làm
  căn chỉnh để cắt chính xác. Persona thêm một dòng: bỏ qua tiếng gọi "Annie ơi" ở đầu lượt.
- **Hình minh hoạ / câu đố khi Annie ngủ:** hình giữ nguyên trên màn hình. Bộ đếm ngủ tính từ lúc Annie nói
  xong, nhưng khi đang có quiz chưa trả lời thì dùng thời gian dài hơn (ví dụ gấp đôi). Thức lại thì nối phiên
  bằng `sessionResumption` nếu handle còn hiệu lực, để Annie tiếp tục đúng hình đang hiện; không được thì mở
  phiên mới và hình cũ vẫn ở đó cho tới khi có `show_visual` mới. Bé vẫn chạm vào hình/đáp án quiz được khi
  Annie ngủ: cú chạm đó đánh thức Annie và gửi tin nhắn `[Bé chọn: …]`/`[Bé chạm: …]` như hiện tại.
- **Cờ cấu hình:** thay `NEXT_PUBLIC_BARGE_IN_MODE` (đang có trong `.env.example`/Dockerfile nhưng không code
  nào đọc) bằng `NEXT_PUBLIC_VOICE_MODE=handsfree|tap`, đặt lúc build. Ngoài ra hạ cấp **tự động** lúc chạy:
  mô hình không tải được hoặc Worker suy luận quá chậm → về chế độ `tap` cho thiết bị đó, kèm thông báo nhẹ.

### 5.6 Đo đạc để chấp nhận

- Wakeword: bắt được ≥ 90% lần gọi của trẻ ở khoảng cách bình thường; kích hoạt nhầm ≤ 1 lần/giờ khi TV bật.
- Annie không tự ngắt lời trong một buổi thử dùng loa ngoài máy tính bảng.
- Từ lúc bé nói xong tới `activityEnd`: trung vị ≤ 600 ms.
- Tỉ lệ cắt lời bé thấp hơn `SilenceDetector` 1 s hiện tại trên bộ ghi âm trẻ em.
- Không gửi byte audio nào khi `asleep` (kiểm bằng test).

## 6. Để lại cho người làm

- Cách huấn luyện wakeword cụ thể (openWakeWord, Heed, onnx-wakeword…), nguồn giọng TTS tiếng Việt, cách
  thu giọng trẻ; frontend đặc trưng audio của wakeword trên trình duyệt (cần kiểm chứng đầu tiên).
- Ngưỡng Smart Turn, các hằng số thời gian (đặt trong `config.ts`, chỉnh được), và đánh giá trên giọng trẻ.
- Chia module cụ thể; giữ phong cách hiện tại: logic thuần (máy trạng thái, bộ ghép lượt) tách khỏi
  trình duyệt để test bằng khung PCM giả.
- Phiên Live lúc thức lại: dùng lại `sessionResumption` handle để Annie nhớ ngữ cảnh trong cùng lần vào
  trang hay mở phiên mới — ưu tiên giữ ngữ cảnh nếu handle còn hiệu lực.
- Ảnh hưởng tới rate limit của `/api/live-token` (mỗi lần thức = một token).
- Hành vi khi máy quá yếu (Worker suy luận chậm): hạ cấp về `SilenceDetector` + nút bấm.
- Chế độ mock (không có API key): pipeline wakeword/VAD/turn vẫn chạy được với `MockLiveSession` hay không.
