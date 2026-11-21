# Gemini Live: ghi chú xác minh & mặc định của W4

> Xác minh ngày 2026-11-21 trên docs Google hiện hành và typings `@google/genai` 3.6.1 (`node_modules/@google/genai/dist/genai.d.ts`).
> Các trang `ai.google.dev/gemini-api/docs/live*` giờ chuyển hướng 301 sang `aistudio.google.com/docs/live-api/*`.
> Ưu tiên của chủ dự án: **độ trễ đầu-cuối thấp nhất**.

## 1. Model
| Model ID | Trạng thái | Function call | Ghi chú |
|---|---|---|---|
| **`gemini-3.8-live`** ← **mặc định** | Mới | sync + **async (NON_BLOCKING)** | "default Live API model for most low-latency voice agent experiences", không có độ trễ suy luận. Không đặt `thinkingLevel` (không hỗ trợ). Proactive audio luôn bật. Không có affective dialog. |
| `gemini-3.8-live-extended-thinking` | Mới | chỉ async (bắt buộc) | Suy luận sâu hơn → chậm hơn. Có `thinkingLevel` low/medium/high. |
| `gemini-3.1-flash-live-preview` | Preview, legacy | chỉ sync | **Không có NON_BLOCKING**: model dừng nói tới khi nhận toolResponse. Không nên dùng. |
| `gemini-2.5-flash-native-audio-preview-12-2025` | Chỉ cho người dùng cũ | sync + async | |

- Tiếng Việt: bảng ngôn ngữ của Live API có "Vietnamese | `vi`" (99 ngôn ngữ, không giới hạn theo model). Model native audio **tự chọn ngôn ngữ, không nhận `languageCode`** → ép bằng system instruction: `RESPOND UNMISTAKABLY IN VIETNAMESE` (đúng mẫu trong best practices).
- Nguồn: https://aistudio.google.com/docs/models · https://aistudio.google.com/docs/live-api/capabilities · https://aistudio.google.com/docs/live-api/tools

## 2. Ephemeral token (server → trình duyệt)
- Server: `new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } }).authTokens.create({ config: { uses, expireTime, newSessionExpireTime, liveConnectConstraints: { model, config }, lockAdditionalFields } })` → `token.name` (dạng `auth_tokens/...`) gửi cho client.
- Client: `new GoogleGenAI({ apiKey: token.name, httpOptions: { apiVersion: "v1beta" } }).live.connect({ model, config, callbacks })`. SDK nhận ra tiền tố `auth_tokens/` và gọi `BidiGenerateContentConstrained?access_token=...`.
- **Phiên bản API:** docs hiện hành nói token "only with the `v1beta` version". SDK 3.6.1 vẫn in cảnh báo cũ "ephemeral token support is in v1alpha only" (chỉ là `console.warn`, không chặn). Code dùng `v1beta` (hằng `LIVE_API_VERSION` trong `apps/web/src/voice/config.ts`); nếu thực tế bị từ chối thì đổi hằng này sang `"v1alpha"` (token và kết nối phải dùng cùng một version).
- Mặc định/giới hạn (typings + docs): `uses` mặc định 1 (resume **không** tính là một lần dùng); `newSessionExpireTime` mặc định 60 s; `expireTime` mặc định 30 phút; cả hai phải < 20 giờ.
- Khoá cấu hình: `liveConnectConstraints.config` + `lockAdditionalFields: []` → SDK sinh `fieldMask` khoá đúng các trường đã đặt. Đã kiểm tra offline (chặn `fetch`): body gửi tới `POST https://generativelanguage.googleapis.com/v1beta/auth_tokens` gồm `bidiGenerateContentSetup` (model, generationConfig.responseModalities/speechConfig, systemInstruction, tools có `behavior: "NON_BLOCKING"`, transcription, VAD, compression) và `fieldMask` tương ứng.
- **Không** khoá `sessionResumption` trong token: trường bị khoá sẽ đè `handle` mà client gửi khi nối lại.
- Nguồn: https://aistudio.google.com/docs/live-api/ephemeral-tokens

**Mặc định của ProAnnie** (`apps/web/app/api/live-token/route.ts`): `uses: 1`, `newSessionExpireTime` = +3 phút (client lấy token lúc mount trang `/talk` — chỉ khi phụ huynh đã đồng ý — trước khi bé bấm mic, để tiết kiệm một vòng request; request đang bay được dùng chung nên React StrictMode không mint 2 token), `expireTime` = +30 phút. `expiresAt` trong `LiveTokenResponse` = hạn **mở phiên mới**; client tự lấy token mới nếu còn < 5 s hoặc token đã dùng.

## 3. Function calling bất đồng bộ
- Khai báo: thêm `behavior: "NON_BLOCKING"` vào `FunctionDeclaration` (enum `Behavior`). Hàm không có trường này vẫn chặn hội thoại.
- Response: `FunctionResponse.scheduling` (enum `FunctionResponseScheduling`): `INTERRUPT` (ngắt và nói kết quả ngay), `WHEN_IDLE` (mặc định, nói sau khi xong lượt hiện tại), `SILENT` (chỉ thêm vào context, không kích hoạt nói). Docs đặt `scheduling` **bên trong** `response`; typings SDK có trường `scheduling` ở cấp `FunctionResponse`. Code đặt cả hai chỗ.
- **Chọn:** cả `show_visual` và `focus_step` là NON_BLOCKING; trả lời ngay `{ output: { ok: true } }` (args sai thì `{ error }`) với `SILENT`, vì kết quả chỉ là xác nhận, Annie không cần nói về nó. Model vừa gọi tool vừa nói tiếp.
- Barge-in (trang capabilities): khi VAD phát hiện ngắt lời, generation bị huỷ và các function call đang chờ bị bỏ (server gửi `toolCallCancellation`). Nếu `ids` chứa đúng id của `show_visual` đang hiện, phiên phát sự kiện `visualCancelled` (id của hình cũ đã bị thay thì bỏ qua); `useTalk` hiện vẫn giữ nguyên hình, UI có thể chọn xoá/làm mờ.
- Plan của `show_visual` được chuẩn hoá trước khi validate (`normalizePlanArgs` trong `toolCalls.ts`): trim, bỏ bước rỗng và cắt còn 5 bước, quiz/data hỏng thì bỏ riêng phần đó, `ageBand` thiếu/sai → `"5-6"`, `kind` chỉ sửa hoa/thường và gạch nối. Thiếu `topic`/`keyIdea` hoặc `kind` lạ thì vẫn trả lỗi.
- Nguồn: https://aistudio.google.com/docs/live-api/tools · https://aistudio.google.com/docs/live-api/capabilities

## 4. Audio
- Vào: PCM 16-bit LE, 16 kHz, mono, `mimeType: "audio/pcm;rate=16000"`, gửi bằng `session.sendRealtimeInput({ audio: { data: base64, mimeType } })`.
- Ra: PCM 16-bit LE 24 kHz (luôn 24 kHz), ở `serverContent.modelTurn.parts[].inlineData.data` (base64).
- Best practices: gửi chunk **20–40 ms**, không đệm (đừng giữ ~1 s audio), hạ mẫu 44.1/48 kHz xuống 16 kHz ở client; nhận `serverContent.interrupted` → **xoá buffer phát ngay**.
- Mic tạm dừng > 1 s → có thể gửi `audioStreamEnd`.
- **Chọn:** AudioWorklet gom chunk 20 ms ở sample rate gốc → main thread hạ mẫu 16 kHz (bộ hạ mẫu có trạng thái, lọc trung bình) → base64 → gửi. Phát lại: `AudioBufferSourceNode` hẹn giờ nối đuôi (gapless), `interrupt()` gọi `stop()` mọi source → im trong 1 render quantum (~3 ms).
- Nguồn: https://aistudio.google.com/docs/live-api · https://aistudio.google.com/docs/live-api/best-practices

## 5. Transcription
- `inputAudioTranscription: {}` và `outputAudioTranscription: {}` trong config. Văn bản tới ở `serverContent.inputTranscription` / `outputTranscription` (`{ text, finished? }`), độc lập thứ tự với model turn. Có thêm `customVocabulary` (≤ 100 từ là tốt nhất) và `languageCodes` (gợi ý BCP-47). v1 **không** đặt, để tránh setup bị từ chối; có thể thử `languageCodes: ["vi"]` sau.
- Transcript chỉ phát lên UI, không gửi/log về server (Global Constraints).

## 6. VAD tự động (server), chỉnh cho trẻ em
Trường: `realtimeInputConfig.automaticActivityDetection = { disabled, startOfSpeechSensitivity, endOfSpeechSensitivity, prefixPaddingMs, silenceDurationMs }`.
- Typings: mặc định của Gemini Live là `START_SENSITIVITY_HIGH` / `END_SENSITIVITY_HIGH`. Docs khuyên `silenceDurationMs` 500–800 ms, mặc định server khoảng 800 ms; `prefixPaddingMs = 0` có thể cắt mất đầu từ.
- **Chọn:** start `HIGH` (trẻ nói nhỏ), end `LOW` (ít vội kết thúc lượt, vì trẻ hay ngập ngừng), `silenceDurationMs: 700`, `prefixPaddingMs: 60`. Đánh đổi: mỗi 100 ms im lặng cộng thẳng vào độ trễ phản hồi. Nếu thấy Annie cắt lời bé → tăng lên 800–900; nếu thấy chậm → 500–600. Hằng số nằm ở `VAD_*` trong `config.ts`.
- Proactive audio luôn bật trên 3.8 Live (model có thể bỏ qua tiếng không liên quan): có lợi khi có tiếng ồn nền hoặc người lớn nói chuyện xung quanh.

## 7. Giọng
- Native audio dùng bộ 30 giọng TTS: Zephyr (Bright), Puck (Upbeat), Charon, Kore (Firm), Fenrir, **Leda (Youthful)**, Orus, Aoede (Breezy), Callirrhoe, Autonoe (Bright), Enceladus, Iapetus, Umbriel, Algieba, Despina, Erinome, Algenib, Rasalgethi, Laomedeia (Upbeat), Achernar (Soft), Alnilam, Schedar, Gacrux, Pulcherrima, **Achird (Friendly)**, Zubenelgenubi, **Vindemiatrix (Gentle)**, Sadachbia (Lively), Sadaltager, **Sulafat (Warm)**.
- Cấu hình: `speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } }`.
- **Chọn:** `Leda`. Nên nghe thử bằng tiếng Việt với Sulafat, Achird, Vindemiatrix trước khi chốt (đổi `LIVE_VOICE_NAME`). Giọng bị khoá trong token.
- Nguồn: https://aistudio.google.com/docs/speech-generation

## 8. Phiên dài
- Audio-only không nén: tối đa 15 phút. Một kết nối WebSocket sống khoảng 10 phút; server gửi `goAway { timeLeft }` trước khi ngắt.
- `contextWindowCompression: { slidingWindow: {} }` để vượt giới hạn 15 phút (audio tốn ~25 token/s). `sessionResumption: {}` → server gửi `sessionResumptionUpdate { newHandle, resumable }`; nối lại bằng `sessionResumption: { handle }`. Handle còn hiệu lực 2 giờ, và nối lại được bằng **cùng token** trong thời hạn `expireTime`.
- **Chọn:** bật cả hai. Client lưu handle mới nhất; WS đóng bất ngờ → tự nối lại bằng handle + token cũ (tối đa 3 lần liên tiếp). Nối lại không được (vd. token quá `expireTime`) hoặc chưa có handle → lấy token mới và mở phiên mới (mất ngữ cảnh), vẫn hỏng mới báo `network`. Sau khi nối lại, lượt đang dở coi như xong (tín hiệu `resumed`) nên phát hết audio đệm là về `listening`.
- `goAway`: không cắt ngang câu Annie; đợi tới khi về `listening` (ranh giới lượt) rồi chủ động đóng socket cũ và nối lại bằng handle. Hết `timeLeft` trước đó thì đường "WS đóng" ở trên lo.
- Nguồn: https://aistudio.google.com/docs/live-api/session-management

## 9. Gửi text giữa phiên (kết quả quiz)
- Docs: `sendRealtimeInput({ text })` tối ưu cho phản hồi nhanh; `sendClientContent({ turns, turnComplete })` giữ thứ tự (trên 3.8 dùng được suốt phiên, nhưng `turnComplete=true` luôn ngắt generation).
- **Chọn:** `sendRealtimeInput({ text })` cho `[Bé chọn: X — đúng/sai]`.

## 10. Ước lượng độ trễ (chưa đo, cần đo khi có key)
| Đoạn | Ước lượng |
|---|---|
| Bé ngừng nói → VAD chốt | ≈ `silenceDurationMs` = 700 ms (khoản lớn nhất, chỉnh được) |
| Model ra audio đầu tiên (3.8 Live, không suy luận) | vài trăm ms (chưa thấy số chính thức) |
| Mạng + chunk vào 20 ms + lead phát 10 ms | ~50–150 ms |
| **Tổng tới tiếng Annie đầu tiên** | **khoảng 1–1,5 s** |
| `show_visual` tới UI | song song với câu nói đầu, nhờ NON_BLOCKING |
| Barge-in: `interrupted` tới → im | < 5 ms ở client (cộng thời gian VAD server phát hiện bé nói) |
| Bấm mic → sẵn sàng nghe | xin mic ‖ token; WebSocket mở song song với mic nếu quyền mic đã cấp sẵn (Permissions API), chưa cấp thì mở sau khi bé cho phép (mic bị từ chối → không mở WS, báo `mic_denied` ngay); token và SDK đã tải sẵn lúc mount |

## 11. Ranh giới lượt (W5, 2026-11-21) — không có token "<end>"
Gemini Live **không** có token kết thúc kiểu `<end>`; ranh giới lượt là các trường có cấu trúc trong `LiveServerContent` (typings `@google/genai` 3.6.1, `genai.d.ts` ~dòng 13040; enum `TurnCompleteReason` ~19273; enum `InteractionStatus` ~11242):

| Trường | Ý nghĩa (typings) | ProAnnie xử lý (`liveSession.ts`, `state.ts`) |
|---|---|---|
| (VAD tự động) `realtimeInputConfig.automaticActivityDetection` | server tự chốt hết lượt của bé | luôn bật, không push-to-talk |
| `generationComplete: true` | model sinh xong nội dung của lượt; với phát realtime, `turnComplete` tới **sau** (server chờ client phát xong). Bị ngắt thì không có `generationComplete` (đi thẳng `interrupted` → `turnComplete`) | tín hiệu `generationComplete` → vẫn `speaking` tới khi hàng đợi phát rỗng, rồi `listening` (không cần chờ `turnComplete`) |
| `turnComplete: true` | model xong lượt | `listening` khi hàng đợi phát đã rỗng (speaking→listening = drained **và** (turnComplete hoặc generationComplete)) |
| `waitingForInput: true` | model không sinh vì đoán người dùng **chưa nói xong** | không chốt transcript của bé, giữ/quay về `listening`, phát `waitingForChild` (UI: "Annie chờ bé…") |
| `turnCompleteReason` | `TURN_COMPLETE_REASON_UNSPECIFIED`, `MALFORMED_FUNCTION_CALL`, `RESPONSE_REJECTED`, `NEED_MORE_INPUT`, `PROHIBITED_INPUT_CONTENT`, `IMAGE_PROHIBITED_INPUT_CONTENT`, `INPUT_TEXT_CONTAIN_PROMINENT_PERSON_PROHIBITED`, … | `NEED_MORE_INPUT` = như `waitingForInput`; `MALFORMED_FUNCTION_CALL` → `console.warn`, giữ hình; `RESPONSE_REJECTED`/`*_PROHIBITED_*` → sự kiện `safetyRedirect` (UI: bong bóng trung tính "Mình hỏi chuyện khác nhé!", không báo lỗi) |
| `interactionStatus` | enum `InteractionStatus`: `INTERACTION_STATUS_UNSPECIFIED` \| `IN_PROGRESS` (server còn xử lý/suy luận nền, có thể còn output) \| `REQUIRES_ACTION` (deprecated) \| `IDLE` (xong hết); "always sent alongside `turn_complete`" | chỉ ghi nhận; v1 không dùng để đổi trạng thái (chưa thấy thực tế, cần đo khi có key) |
| `interrupted: true` | client (bé nói) ngắt generation | xoá hàng đợi phát ngay, giữ hình |

Chưa kiểm chứng với server thật (chưa có key): thứ tự/tần suất thực tế của `waitingForInput` và `turnCompleteReason` trên `gemini-3.8-live`.

## 12. Vọng âm & barge-in (W5)
- **getUserMedia**: `echoCancellation`, `noiseSuppression`, `autoGainControl` = `true` (`capture.ts`). Worklet thu mic không có output nên không vọng ngược.
- **Đường phát cho AEC**: audio Annie đi `AudioBufferSourceNode` (hàng đợi gapless như cũ) → `MediaStreamAudioDestinationNode` → `<audio>.srcObject` (`output.ts`), thay vì thẳng `ctx.destination`. Lý do: AEC của trình duyệt chắc chắn có tín hiệu tham chiếu với audio phát qua phần tử media/WebRTC; audio Web Audio phát thẳng ra loa thì tuỳ trình duyệt (Chrome desktop trước đây không trừ). `play()` gọi trong user gesture; bị chặn → tự quay về `ctx.destination`. Ngắt lời: `stop()` mọi source ngay, thẻ `<audio>` chỉ còn đệm vài chục ms.
- **Hiệu quả AEC theo từng trình duyệt CHƯA được kiểm chứng** (Chrome/Edge/Safari iPad/Android). Cần thử bằng loa ngoài khi có key.
- **Chế độ barge-in** (`NEXT_PUBLIC_BARGE_IN_MODE`, mặc định `tap`):
  - `tap`: khi Annie đang nói (`state === "speaking"`), khung mic **bị bỏ** trong đường thu (`MicGate` trong `onMic`, không gửi, không đệm), nên tiếng Annie lọt mic không thể tự ngắt lời. Bé chạm Annie hoặc nút mic (✋) → `session.interrupt()`: xoá phát tại máy, phát `interrupted`, về `listening`, mic gửi lại; phần audio/lời còn lại của lượt đó bị bỏ tới khi server gửi `interrupted`/`generationComplete`/`turnComplete` (WS giữ thứ tự nên audio của lượt mới luôn tới sau) hoặc client gửi text (`sendText`, vd. kết quả quiz). Nếu server đã xong lượt (chỉ còn audio đệm tại máy) thì không bỏ gì. Không mở lại theo `inputTranscription` (transcript tới trễ của câu cũ sẽ làm audio cũ phát lại). Chạm mic lúc "thinking" cũng huỷ câu trả lời sắp tới; lúc "connecting" thì huỷ kết nối.
  - Khi cổng mic `tap` đóng (Annie bắt đầu nói) client gửi `sendRealtimeInput({ audioStreamEnd: true })` để VAD server không giữ "hoạt động" dở; cổng mở lại thì gửi audio như thường (gửi audio là mở lại luồng).
  - `voice`: mic gửi liên tục, VAD server tự ngắt (hành vi cũ; nên dùng với tai nghe/AEC tốt).
- "Chạm để nghe" của EduKit (`speechSynthesis` trong LabeledScene/CountingObjects) bị tắt trong lúc Annie nói (`setTapToHearSuppressed`) và bị `cancel()` khi Annie bắt đầu nói, để hai giọng không chồng nhau.

## 13. Hội thoại theo lượt (đổi 2026-11-21 theo yêu cầu chủ dự án)

Lý do: với VAD tự động, tiếng vọng từ loa / tiếng ồn xung quanh bị nhận là bé nói → lượt của Annie bị ngắt.

- `realtimeInputConfig.automaticActivityDetection.disabled = true` (khoá luôn trong ephemeral token).
- Bé bấm mic → `sendRealtimeInput({ activityStart: {} })`, mic gửi audio; bấm lần nữa / quá `CHILD_TURN_MAX_MS` (20 s) → `sendRealtimeInput({ activityEnd: {} })`.
- Ngoài lượt của bé: khung mic bị bỏ ở client. Bấm mic khi Annie đang nói = dừng audio tại máy + `activityStart` (server dừng lượt cũ).
- Bấm mic khi còn đang kết nối: lời bé được giữ (tối đa 20 s) và gửi bù đúng thứ tự start → audio → end khi kết nối xong.
- Bỏ: chế độ barge-in `tap`/`voice` (`NEXT_PUBLIC_BARGE_IN_MODE` không còn tác dụng), `audioStreamEnd`.
- Kiểm chứng với API thật (gemini-3.8-live): audio không kèm activityStart bị bỏ qua; một lượt đúng → transcript chính xác, audio đầu tiên ~1.7 s sau activityEnd; 4 s tiếng ồn gửi trong lúc Annie nói → **không** có `interrupted`, Annie nói trọn lượt.
- **Tự gửi khi bé im lặng** (thêm 2026-11-21): `silence.ts` phát hiện ở client — bé đã nói ≥ 250 ms rồi im liên tục `CHILD_SILENCE_END_MS` (1 s) → `activityEnd`, mic đóng ngay. Ngưỡng thích nghi theo tiếng nền (min RMS 1.5 s gần nhất, chặn 1000; tiếng nói ≥ max(500, nền × 3)). Bấm mà không nói gì → kết thúc sau `CHILD_NO_SPEECH_MS` (8 s). Kiểm tra với giọng thật có ngập ngừng ("Annie ơi... vì sao..."), phòng yên tĩnh và phòng ồn: không cắt giữa câu, gửi ~1 s sau khi bé dừng.
