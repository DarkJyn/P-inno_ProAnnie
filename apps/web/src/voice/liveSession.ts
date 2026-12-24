/**
 * Phiên Gemini Live thật (chỉ chạy trên trình duyệt). Kết nối thẳng tới Google bằng ephemeral
 * token — audio không đi qua server của mình.
 *
 * Tối ưu độ trễ:
 * - AudioContext tạo đồng bộ trong start() (user gesture) → không bị chặn autoplay.
 * - Xin mic ‖ lấy token chạy song song. WebSocket mở song song với mic nếu quyền mic đã được cấp
 *   từ trước (Permissions API); chưa cấp thì chờ bé cho phép rồi mới mở → mic bị từ chối thì không
 *   tốn token/kết nối (`mic_denied` báo ngay).
 * - Mic bắt đầu thu ngay khi được cấp quyền; audio trước lúc WS mở được đệm (≤ 2 s) rồi xả.
 * - Chunk 20 ms, không đệm thêm; phát audio ra theo từng chunk ngay khi tới (gapless).
 * - toolResponse trả ngay; tool NON_BLOCKING nên model không dừng nói.
 */
import { GoogleGenAI, type LiveServerMessage, type Session } from "@google/genai";
import type { LiveTokenResponse } from "@proannie/contracts";
import { MicDeniedError, requestMic, startCapture, type MicCapture } from "./capture";
import { CHILD_NO_SPEECH_MS, CHILD_SILENCE_END_MS, CHILD_TURN_MAX_MS, INPUT_MIME_TYPE, LIVE_API_VERSION, NOT_HEARD_MESSAGE, NOT_HEARD_WAIT_MS, OUTPUT_SAMPLE_RATE, buildLiveConnectConfig } from "./config";
import { VoiceEmitter } from "./emitter";
import { base64ToPcm16, pcm16ToBase64, pcm16ToFloat32 } from "./pcm";
import { createAnnieOutput, type AnnieOutput } from "./output";
import { PlaybackQueue, type AudioContextLike } from "./playback";
import { initialMachine, reduceVoice, type VoiceMachine, type VoiceSignal } from "./state";
import { SilenceDetector } from "./silence";
import { EnergySpeechGate } from "./speechGate";
import { voiceDebug } from "./debug";
import { SilenceTrim, SpokenText } from "./spokenText";
import { Story, type StoryCue } from "./story";
import { handleToolCall } from "./toolCalls";
import type { StartOptions, VoiceErrorCode, VoiceEvents, VoiceSession } from "./types";

type LiveToken = Extract<LiveTokenResponse, { mock: false }>;

export const LIVE_TOKEN_URL = "/api/live-token";
/** Lời bé nói trong lúc còn đang kết nối (bấm mic ngay khi vào trang): giữ tối đa cả một lượt. */
const PREROLL_MAX_CHUNKS = Math.ceil(CHILD_TURN_MAX_MS / 20);
const TOKEN_SAFETY_MS = 5000;
const MAX_RECONNECTS = 3;
/**
 * Lượt đã bỏ mà server không báo hết (lượt câm, không có gì để trả lời): quá ngần này không thấy gì thêm của nó
 * thì coi như đã hết, kẻo câu trả lời sau bị nuốt theo.
 */
export const STALE_TURN_MS = 2500;
/** Loa đọc hết đoạn kể mà server chưa đóng lượt: chờ thêm bấy lâu rồi mời bước sau luôn. */
export const TURN_CLOSE_MS = 700;
/** Phụ đề chạy theo giọng: nhịp cập nhật. */
const CAPTION_TICK_MS = 80;
/** Đang kể mà không thấy gì thêm bấy lâu (kể từ khi hết tiếng): mời Annie kể bước kế, hoặc trả lượt cho bé. */
export const STORY_GAP_MS = 5000;
/** turnCompleteReason (enum TurnCompleteReason) mà UI chỉ nên báo nhẹ nhàng, trung tính. */
const SAFETY_REASONS = new Set([
  "RESPONSE_REJECTED",
  "PROHIBITED_INPUT_CONTENT",
  "IMAGE_PROHIBITED_INPUT_CONTENT",
  "INPUT_TEXT_CONTAIN_PROMINENT_PERSON_PROHIBITED",
]);

class VoiceError extends Error {
  constructor(
    readonly code: VoiceErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export async function fetchLiveToken(fetchImpl: typeof fetch = fetch): Promise<LiveTokenResponse> {
  let res: Response;
  try {
    res = await fetchImpl(LIVE_TOKEN_URL, { cache: "no-store" });
  } catch (err) {
    throw new VoiceError("network", `Không kết nối được máy chủ: ${(err as Error)?.message ?? err}`);
  }
  if (!res.ok) throw new VoiceError("token", `Không lấy được token (HTTP ${res.status}).`);
  return (await res.json()) as LiveTokenResponse;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface LiveSessionOptions {}

export class LiveVoiceSession implements VoiceSession {
  readonly mode = "live" as const;
  private readonly em = new VoiceEmitter();
  /** Đang trong lượt của bé (đã activityStart, chưa activityEnd). Ngoài lượt: không gửi mic. */
  private childTurn = false;
  /** Lượt của bé mở/đóng trước khi kết nối xong → gửi bù khi vừa kết nối (flushPendingTurn). */
  private turnStartPending = false;
  private turnEndPending = false;
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private noSpeechTimer: ReturnType<typeof setTimeout> | null = null;
  /** Bé nói xong rồi im một chút → tự gửi lượt. */
  private readonly silence = new SilenceDetector({ silenceMs: CHILD_SILENCE_END_MS });
  /** Cả lượt của bé đã gửi bù lúc vừa kết nối → sau "connected" chuyển ngay sang "thinking". */
  private flushedWholeTurn = false;
  /**
   * Số lượt đã bỏ (ngắt lời, bỏ câu đang nói dở) mà server chưa báo hết. > 0: audio, lời và lời gọi vẽ tới lúc này
   * là của lượt cũ → bỏ. Mỗi `turnComplete` / `interrupted` trừ một; tin mới của bé KHÔNG xoá được.
   */
  private stale = 0;
  /** Mốc cuối cùng còn thấy lượt cũ (xem STALE_TURN_MS). */
  private staleSeen = 0;
  /** Vừa đóng lượt cũ bằng `interrupted`: `turnComplete` trống theo sau vẫn là của nó. */
  private staleTail = false;
  /**
   * Bé đã bảo thôi (về nhà, chạm Annie): im tới khi bé hỏi tiếp. Sau mỗi lời gọi tool, Gemini mở thêm một lượt
   * kể tiếp; không chặn thì Annie im một nhịp rồi lại nói phần cũ.
   */
  private hushed = false;
  /** Trong lúc im vẫn có lượt cũ đang chảy dở. */
  private hushOpen = false;
  /** Bài đang kể: từ show_visual tới khi hỏi xong câu đố, mic không mở (xem story.ts). */
  private story: Story | null = null;
  /** Đoạn kể hiện tại: đã nghe Annie chưa, server sinh xong chưa, lượt phía server còn mở không. */
  private seg = { heard: false, done: false, open: true };
  /** Bước vừa mời: hình chuyển đúng lúc loa bắt đầu đọc bước đó. */
  private cueStep: number | null = null;
  /** Lời nhắc kể tiếp vừa cắt một lượt còn mở: turnComplete sắp tới là của lượt đó. */
  private nudgeTail = false;
  private storyTimer: ReturnType<typeof setTimeout> | null = null;
  /** id của lời gọi show_visual đang hiện trên sân khấu (để khớp toolCallCancellation). */
  private visualCallId: string | null = null;
  /** Server gửi goAway → nối lại ở ranh giới lượt kế tiếp (khi về "listening"). */
  private goAwayPending = false;
  /** Đã thử mở phiên mới bằng token mới (sau khi resume thất bại) mà chưa nhận được tin nào. */
  private freshTried = false;
  /** Mã kết nối hiện tại; callback của socket cũ (đã thay) bị bỏ qua. */
  private connSeq = 0;
  private output: AnnieOutput | null = null;
  private machine: VoiceMachine = initialMachine;

  // [DEMO rảnh tay] Tự mở lượt của bé khi phát hiện tiếng nói (mic mở liên tục, không cần bấm).
  private autoTurn = false;
  private readonly gate = new EnergySpeechGate();
  /** ~300 ms audio gần nhất trước khi mở lượt (để không mất âm đầu). */
  private ring: Int16Array[] = [];
  /** Không mở lượt trước mốc này (đuôi tiếng vọng ngay sau khi Annie nói xong). */
  private guardUntil = 0;

  private token: LiveToken | null;
  private tokenUsed = false;
  private resumeHandle: string | undefined;
  private reconnects = 0;

  private ctx: AudioContext | null = null;
  private playback: PlaybackQueue | null = null;
  private capture: MicCapture | null = null;
  /** Mic hỏng trong lúc bé chỉ hỏi bằng cú chạm (xem StartOptions.waitMic). */
  private micError: VoiceError | null = null;
  private session: Session | null = null;
  private open = false;
  private stopped = true;
  private generation = 0;

  private preroll: Int16Array[] = [];
  private pendingTexts: string[] = [];

  /**
   * Bé đang chờ Annie đáp: `text` = câu gửi bằng chữ (chạm món trên bàn), null = bé vừa nói.
   * Gemini có khi đóng lượt mà không nói gì; không để ý thì Annie im luôn, bé không biết phải làm gì.
   */
  private owed: { text: string | null; retried: boolean } | null = null;
  private owedTimer: ReturnType<typeof setTimeout> | null = null;
  /** Lượt vừa rồi của bé có ra chữ không (tiếng ồn thì không). */
  private childHeard = false;
  private childText = "";
  private childFinal = true;
  private readonly spoken = new SpokenText();
  private readonly trim = new SilenceTrim(OUTPUT_SAMPLE_RATE);
  private annieFinal = true;
  /** Server đã đóng lượt nhưng loa còn đọc: chốt phụ đề khi hết tiếng. */
  private annieClosing = false;
  private annieShown = "";
  private captionTimer: ReturnType<typeof setInterval> | null = null;

  constructor(token: LiveToken | null, _opts: LiveSessionOptions = {}) {
    this.token = token;
  }

  on<K extends keyof VoiceEvents>(ev: K, cb: (p: VoiceEvents[K]) => void): () => void {
    return this.em.on(ev, cb);
  }

  async start(opts: StartOptions = {}): Promise<void> {
    const wantMic = opts.mic !== false;
    const waitMic = wantMic && opts.waitMic !== false;
    this.micError = null;
    if (!this.stopped) return;
    this.stopped = false;
    const gen = ++this.generation;
    this.signal("start");

    // --- Đồng bộ, trong user gesture ---
    let ctx: AudioContext;
    try {
      ctx = new AudioContext({ latencyHint: "interactive" });
      this.ctx = ctx;
      void ctx.resume().catch(() => {});
      // Phát qua <audio> để AEC của trình duyệt có tín hiệu tham chiếu (xem output.ts).
      this.output = createAnnieOutput(ctx, (dest) => this.playback?.setDestination(dest));
      this.playback = new PlaybackQueue(ctx as unknown as AudioContextLike, {
        sampleRate: OUTPUT_SAMPLE_RATE,
        destination: this.output.destination,
        onPlayingChange: (p) => {
          this.signal(p ? "audioStart" : "audioDrained");
          if (p) return this.stopStoryTimer();
          this.showSpoken();
          if (!this.story) return;
          this.watchStory();
          this.storyBeat();
        },
        onInterrupted: () => this.em.emit("interrupted", undefined),
      });
    } catch (err) {
      this.fail(new VoiceError("unknown", `Không mở được âm thanh: ${(err as Error)?.message ?? err}`));
      return;
    }

    // --- Song song: mic ‖ token; WebSocket mở khi mic đã chắc có (hoặc quyền mic đã cấp sẵn) ---
    const micTask = wantMic ? this.startMic(ctx, gen) : Promise.resolve();
    if (!waitMic)
      micTask.catch((err) => {
        if (gen !== this.generation) return;
        this.micError = classify(err); // chưa cần mic thì chưa báo; bé bấm cốc để nói mới báo
        if (this.childTurn) this.fail(this.micError);
      });
    const tokenTask = this.ensureToken();
    micTask.catch(() => {}); // lỗi được xử lý ở Promise.all bên dưới
    tokenTask.catch(() => {});
    const parallel = waitMic ? await micPermissionGranted() : true;
    if (gen !== this.generation) return;
    const connTask = (parallel ? tokenTask : Promise.all([tokenTask, micTask]).then(([t]) => t)).then((tok) =>
      gen === this.generation ? this.connect(tok, gen) : undefined,
    );

    try {
      // Lỗi nào tới trước (mic bị từ chối, token, mạng) thì báo ngay, không chờ việc còn lại.
      await Promise.all(waitMic ? [micTask, connTask] : [connTask]);
    } catch (err) {
      if (gen === this.generation) this.fail(classify(err));
      return;
    }
    if (gen !== this.generation) return;
    this.signal("connected");
    if (this.flushedWholeTurn) {
      this.flushedWholeTurn = false;
      this.signal("childSpoke");
    }
  }

  /** Xin mic + nối worklet. Track mic luôn được dừng nếu lỗi giữa chừng hoặc phiên đã đổi (stop/fail). */
  private async startMic(ctx: AudioContext, gen: number): Promise<void> {
    const stream = await requestMic();
    if (gen !== this.generation) {
      stopTracks(stream);
      return;
    }
    let cap: MicCapture;
    try {
      cap = await startCapture(ctx, stream, (pcm) => this.onMic(pcm));
    } catch (err) {
      stopTracks(stream);
      throw err;
    }
    if (gen !== this.generation) {
      cap.stop();
      return;
    }
    this.capture = cap;
  }

  stop(): void {
    this.generation++;
    this.stopped = true;
    this.teardown();
    this.signal("stop");
  }

  /**
   * Bé chạm Annie / nút mic để ngắt lời: im ngay tại máy, phát `interrupted`, mở lại mic.
   * Phần audio còn lại của lượt này (server vẫn đang sinh) bị bỏ tới khi lượt kết thúc.
   */
  interrupt(): void {
    // Đang kết nối (hay nối lại): câu chữ còn chờ cũng là thứ bé vừa bỏ. sendText() gọi vào đây trước khi
    // xếp hàng, nên lúc chờ chỉ còn câu mới nhất (không bao giờ hai câu trả lời).
    this.pendingTexts = [];
    this.settle();
    this.endStory();
    const m = this.machine;
    this.hushed = m.state !== "idle" && m.state !== "connecting" && m.state !== "error";
    this.hushOpen = false;
    if (m.state !== "speaking" && m.state !== "thinking") return;
    // Chỉ chờ lượt cũ khi server CHƯA đóng nó; đóng rồi (chỉ còn audio đệm tại máy) mà vẫn chờ
    // thì lượt kế tiếp (vd. sendText của quiz) sẽ bị bỏ → Annie câm.
    if (!m.turnDone) this.abandonTurn();
    this.finalizeAnnie(true);
    this.playback?.clear();
    this.em.emit("interrupted", undefined);
    this.signal("interrupted");
  }

  sendText(text: string): void {
    const t = text.trim();
    if (!t) return;
    this.unhush();
    // Annie còn đang nói hay nghĩ câu trước: im ngay tại máy và bỏ lượt đó, kẻo câu cũ phát nốt đè lên câu mới.
    this.interrupt();
    this.hushed = false;
    // Đã phát hết tiếng nhưng server chưa gửi turnComplete: tin đóng muộn đó không được tính cho câu mới.
    if (this.machine.state === "listening" && !this.machine.turnDone) this.abandonTurn();
    this.owed = { text: t, retried: false };
    if (this.session && this.open) {
      // Còn lượt cũ chưa đóng: sendClientContent(turnComplete) chắc chắn ngắt nó; lúc rảnh thì đường nhanh.
      if (this.staleTurns() > 0) this.session.sendClientContent({ turns: [{ role: "user", parts: [{ text: t }] }], turnComplete: true });
      else this.session.sendRealtimeInput({ text: t });
      // Sang "thinking" ngay: bé thấy Annie đang nghĩ, không tưởng cú chạm bị lỡ mà hỏi thêm câu nữa.
      this.signal("childSpoke");
    } else this.pendingTexts.push(t);
  }

  /**
   * Bỏ lượt đang mở: đóng activity, vứt phần audio còn đệm, bỏ luôn câu trả lời cho lượt đó.
   * sendText() gọi ngay sau sẽ mở lượt mới; câu trả lời tới muộn của lượt bỏ vẫn bị bỏ.
   */
  cancelChildTurn(): void {
    if (!this.childTurn) return;
    voiceDebug({ kind: "turn", status: "bỏ lượt" });
    this.childTurn = false;
    this.clearTurnTimer();
    this.preroll = [];
    // Chưa kịp gửi activityStart (đang kết nối) thì server chưa biết gì về lượt này.
    if (this.session && this.open && !this.turnStartPending) {
      this.sendActivity("activityEnd");
      this.abandonTurn();
    }
    this.turnStartPending = this.turnEndPending = false;
    this.em.emit("childTurn", false);
  }

  /**
   * Bé bấm mic: mở lượt của bé. Annie đang nói/nghĩ → im ngay (activityStart cũng báo server dừng lượt cũ).
   * Gọi được cả khi đang kết nối: lời bé được giữ lại và gửi bù khi kết nối xong.
   */
  beginChildTurn(): void {
    if (this.childTurn || this.stopped) return;
    if (this.micError) return this.fail(this.micError);
    this.settle();
    this.childHeard = false;
    this.endStory();
    this.unhush();
    if (this.machine.state === "speaking" || this.machine.state === "thinking") this.interrupt();
    this.hushed = false;
    this.childTurn = true;
    this.preroll = [];
    if (this.session && this.open) this.sendActivity("activityStart");
    else {
      this.turnStartPending = true;
      this.turnEndPending = false;
    }
    this.silence.reset();
    this.turnTimer = setTimeout(() => this.endChildTurn(), CHILD_TURN_MAX_MS);
    this.noSpeechTimer = setTimeout(() => {
      if (!this.silence.heardSpeech) this.endChildTurn();
    }, CHILD_NO_SPEECH_MS);
    this.em.emit("childTurn", true);
  }

  /** Bé bấm lần nữa (hoặc quá CHILD_TURN_MAX_MS): gửi lượt, Annie bắt đầu nghĩ. */
  endChildTurn(): void {
    if (!this.childTurn) return;
    voiceDebug({ kind: "turn", status: "gửi lượt" });
    this.childTurn = false;
    this.clearTurnTimer();
    if (this.session && this.open) this.sendActivity("activityEnd");
    else this.turnEndPending = true;
    this.owed = { text: null, retried: false };
    this.em.emit("childTurn", false);
    this.signal("childSpoke");
  }

  /**
   * [DEMO rảnh tay] Bật/tắt tự mở lượt: khi Annie đang nghe (không nói/nghĩ), tiếng nói của bé tự mở lượt;
   * SilenceDetector hiện có tự gửi lượt khi bé im. Khi Annie đang nói/nghĩ thì KHÔNG mở (chỉ wakeword ngắt được).
   */
  setAutoTurn(on: boolean): void {
    this.autoTurn = on;
    this.ring = [];
    this.gate.reset();
  }

  // ---------------------------------------------------------------- internals

  /**
   * Gọi mỗi khi có thể một đoạn kể vừa xong: đã nghe Annie, server sinh xong, loa đọc hết.
   * Server thường đóng lượt trễ hơn loa một chút: chờ thêm một nhịp để khỏi phải cắt lượt đó.
   */
  private storyBeat() {
    const g = this.seg;
    if (!this.story || !g.heard || !g.done || this.machine.playing) return;
    if (g.open) this.storyIn(TURN_CLOSE_MS, () => this.advanceStory());
    else this.advanceStory();
  }

  private advanceStory() {
    this.showSpoken();
    const cue = this.session && this.open ? this.story?.next() : null;
    if (!cue) return this.endStory();
    this.seg.heard = this.seg.done = false;
    if (cue.restMs) this.storyIn(cue.restMs, () => this.sendCue(cue));
    else this.sendCue(cue);
  }

  private sendCue(cue: StoryCue) {
    if (!this.session || !this.open) return this.endStory();
    voiceDebug({ kind: "turn", status: `mời kể: ${cue.message}` });
    this.finalizeAnnie();
    this.nudgeTail = this.seg.open;
    this.seg = { heard: false, done: false, open: true };
    this.cueStep = cue.step;
    this.session.sendRealtimeInput({ text: cue.message });
    this.watchStory();
  }

  /** Không thấy gì thêm thì mời bước kế, đừng để bé nhìn hình đứng im. */
  private watchStory() {
    this.storyIn(STORY_GAP_MS, () => this.advanceStory());
  }

  private storyIn(ms: number, then: () => void) {
    this.stopStoryTimer();
    this.storyTimer = setTimeout(then, ms);
  }

  private stopStoryTimer() {
    if (this.storyTimer) clearTimeout(this.storyTimer);
    this.storyTimer = null;
  }

  private dropStory() {
    this.stopStoryTimer();
    this.story = null;
    this.nudgeTail = false;
    this.cueStep = null;
  }

  private endStory() {
    if (!this.story) return;
    this.dropStory();
    this.signal("release");
  }

  private abandonTurn() {
    this.stale = this.staleTurns() + 1;
    this.staleSeen = Date.now();
  }

  /** Bé hỏi tiếp: nghe lại Annie. Lượt cũ còn chảy dở thì vẫn phải bỏ cho hết. */
  private unhush() {
    if (this.hushed && this.hushOpen && this.staleTurns() === 0) this.abandonTurn();
    this.hushed = this.hushOpen = false;
  }

  private staleTurns(): number {
    if (this.stale && Date.now() - this.staleSeen > STALE_TURN_MS) this.stale = 0;
    return this.stale;
  }

  private clearTurnTimer() {
    if (this.turnTimer) clearTimeout(this.turnTimer);
    if (this.noSpeechTimer) clearTimeout(this.noSpeechTimer);
    this.turnTimer = this.noSpeechTimer = null;
  }

  private sendActivity(kind: "activityStart" | "activityEnd") {
    try {
      this.session?.sendRealtimeInput({ [kind]: {} });
    } catch {
      /* socket đang đóng — onclose sẽ xử lý */
    }
  }

  /** Vừa kết nối: gửi bù lượt của bé đã bấm trong lúc chờ (đúng thứ tự start → audio → end). */
  private flushPendingTurn() {
    if (this.turnStartPending) this.sendActivity("activityStart");
    for (const pcm of this.preroll) this.sendAudio(pcm);
    this.preroll = [];
    if (this.turnStartPending && this.turnEndPending) {
      this.sendActivity("activityEnd");
      this.flushedWholeTurn = true;
    }
    this.turnStartPending = this.turnEndPending = false;
  }


  private async ensureToken(): Promise<LiveToken> {
    const t = this.token;
    if (t && !this.tokenUsed && Date.parse(t.expiresAt) - Date.now() > TOKEN_SAFETY_MS) return t;
    const res = await fetchLiveToken();
    if (res.mock) throw new VoiceError("token", "Máy chủ chưa có GEMINI_API_KEY (chế độ mock).");
    this.token = res;
    this.tokenUsed = false;
    return res;
  }

  private async connect(tok: LiveToken, gen: number): Promise<void> {
    const id = ++this.connSeq;
    const current = () => gen === this.generation && id === this.connSeq;
    const ai = new GoogleGenAI({ apiKey: tok.token, httpOptions: { apiVersion: LIVE_API_VERSION } });
    this.tokenUsed = true;
    let session: Session;
    try {
      session = await ai.live.connect({
        model: tok.model,
        config: buildLiveConnectConfig({ resumeHandle: this.resumeHandle }),
        callbacks: {
          onmessage: (m) => {
            if (current()) this.onMessage(m);
          },
          onerror: (e) => {
            if (current() && !this.stopped) console.warn("[voice] live error", e);
          },
          onclose: (e) => {
            if (current()) this.onClose(e, gen);
          },
        },
      });
    } catch (err) {
      throw new VoiceError("network", `Không kết nối được Gemini Live: ${(err as Error)?.message ?? err}`);
    }
    if (!current()) {
      try {
        session.close();
      } catch {
        /* ignore */
      }
      return;
    }
    this.session = session;
    this.open = true;
    this.flushPendingTurn();
    for (const t of this.pendingTexts) session.sendRealtimeInput({ text: t });
    // Câu chữ chờ sẵn = một lượt đã gửi: sau "connected" sang "thinking".
    if (this.pendingTexts.length) this.flushedWholeTurn = true;
    this.pendingTexts = [];
  }

  private onClose(e: CloseEvent | undefined, gen: number) {
    this.open = false;
    this.session = null;
    if (this.stopped) return;
    void this.recover(gen, e);
  }

  /**
   * Nối lại sau khi WS đóng (hết ~10 phút, goAway, rớt mạng):
   * 1. Có resumption handle → nối lại bằng token cũ (tối đa MAX_RECONNECTS lần liên tiếp).
   * 2. Không được (token hết hạn / handle hỏng / chưa có handle) → lấy token MỚI, mở phiên mới
   *    (mất ngữ cảnh hội thoại nhưng bé nói tiếp được). Một lần, tới khi nhận được tin của server.
   * 3. Vẫn hỏng → lỗi `network`.
   * Sau khi nối lại: tín hiệu "resumed" → lượt đang dở coi như xong (không kẹt "speaking").
   */
  private async recover(gen: number, e?: CloseEvent) {
    const tok = this.token;
    if (this.resumeHandle && tok && this.reconnects < MAX_RECONNECTS) {
      this.reconnects++;
      try {
        await this.connect(tok, gen);
        if (gen === this.generation) this.signal("resumed");
        return;
      } catch (err) {
        if (gen !== this.generation) return;
        console.warn("[voice] resume failed, opening a fresh session", err);
      }
    }
    if (gen !== this.generation || this.stopped) return;
    if (!this.freshTried) {
      this.freshTried = true;
      this.resumeHandle = undefined;
      this.tokenUsed = true; // bắt buộc lấy token mới
      try {
        const fresh = await this.ensureToken();
        if (gen !== this.generation) return;
        await this.connect(fresh, gen);
        if (gen === this.generation) this.signal("resumed");
      } catch (err) {
        if (gen === this.generation) this.fail(classify(err));
      }
      return;
    }
    const reason = e?.reason ? ` (${e.reason})` : "";
    this.fail(new VoiceError("network", `Mất kết nối với Annie${reason}.`));
  }

  /** goAway: đổi kết nối ở ranh giới lượt (đang "listening"), không cắt ngang câu Annie đang nói. */
  private maybeRotateConnection() {
    if (!this.goAwayPending || this.stopped || this.machine.state !== "listening" || !this.session || !this.open) return;
    this.goAwayPending = false;
    const old = this.session;
    const gen = this.generation;
    this.session = null;
    this.open = false;
    this.connSeq++; // callback của socket cũ bị bỏ qua từ đây
    try {
      old.close();
    } catch {
      /* ignore */
    }
    void this.recover(gen);
  }

  private onMic(pcm: Int16Array) {
    if (!this.childTurn && this.autoTurn) this.autoTurnFrame(pcm);
    // Theo lượt: chỉ gửi khi bé đang trong lượt của mình (tiếng ồn / tiếng Annie từ loa bị bỏ).
    if (!this.childTurn) return;
    if (this.session && this.open && !this.turnStartPending) this.sendAudio(pcm);
    else {
      this.preroll.push(pcm);
      if (this.preroll.length > PREROLL_MAX_CHUNKS) this.preroll.shift();
    }
    // Bé nói xong rồi im một chút → tự gửi lượt (mic đóng ngay, tiếng ồn sau đó không lọt vào).
    if (this.silence.push(pcm)) this.endChildTurn();
  }

  /** [DEMO rảnh tay] Ngoài lượt: đệm ~300 ms, bé bắt đầu nói → mở lượt và gửi kèm phần đệm. */
  private autoTurnFrame(pcm: Int16Array) {
    const st = this.machine.state;
    if (st !== "listening" && st !== "connecting") {
      this.ring = [];
      this.gate.reset();
      return;
    }
    this.ring.push(pcm);
    if (this.ring.length > 15) this.ring.shift();
    if (Date.now() < this.guardUntil) return;
    if (!this.gate.push(pcm)) return;
    const pre = this.ring;
    this.ring = [];
    voiceDebug({ kind: "turn", status: "mở lượt (phát hiện tiếng nói)" });
    this.beginChildTurn();
    // Khung hiện tại nằm trong `pre` và sẽ được onMic gửi tiếp → bỏ nó khỏi phần đệm để không gửi 2 lần.
    pre.pop();
    for (const c of pre) {
      if (this.session && this.open && !this.turnStartPending) this.sendAudio(c);
      else this.preroll.push(c);
      this.silence.push(c);
    }
  }

  private sendAudio(pcm: Int16Array) {
    try {
      this.session?.sendRealtimeInput({ audio: { data: pcm16ToBase64(pcm), mimeType: INPUT_MIME_TYPE } });
    } catch {
      /* socket đang đóng — onclose sẽ xử lý */
    }
  }

  private onMessage(m: LiveServerMessage) {
    // Server đã trả lời trên kết nối này → các lần thử nối lại sau này được tính lại từ đầu.
    this.reconnects = 0;
    this.freshTried = false;
    const upd = m.sessionResumptionUpdate;
    if (upd?.resumable && upd.newHandle) this.resumeHandle = upd.newHandle;

    if (m.goAway) {
      this.goAwayPending = true;
      this.maybeRotateConnection();
    }

    const cancelled = m.toolCallCancellation?.ids;
    if (cancelled?.length && this.visualCallId && cancelled.includes(this.visualCallId)) {
      this.visualCallId = null;
      this.em.emit("visualCancelled", undefined);
    }

    if (m.toolCall) {
      const old = this.hushed || this.staleTurns() > 0;
      if (old) this.staleSeen = Date.now();
      else {
        this.staleTail = false;
        this.settle();
      }
      handleToolCall(
        m.toolCall,
        {
          showVisual: (plan, callId) => {
            // Lượt bé đã bỏ (về nhà, ngắt lời): hình của nó không được hiện lên bàn. Vẫn trả toolResponse.
            if (old) return;
            this.visualCallId = callId ?? null;
            if (this.story?.repeats(plan)) {
              this.seg = { heard: false, done: false, open: true };
              return this.watchStory();
            }
            this.dropStory();
            this.story = new Story(plan);
            this.seg = { heard: false, done: false, open: true };
            this.signal("hold");
            this.em.emit("showVisual", plan);
            // đứng ở bước 1 suốt câu mở đầu, kẻo cảnh tự chạy trước rồi giật lùi
            if (this.story.hasSteps) this.em.emit("focusStep", 1);
            this.watchStory();
          },
          focusStep: (step) => {
            // đang kể thì nhịp do story cầm
            if (!old && !this.story) this.em.emit("focusStep", step);
          },
        },
        (functionResponses) =>
          this.session?.sendToolResponse({
            functionResponses: functionResponses as unknown as Parameters<Session["sendToolResponse"]>[0]["functionResponses"],
          }),
      );
    }

    const sc = m.serverContent;
    if (!sc) return;

    // Lượt đã bỏ: nuốt audio + lời của nó tới khi server báo lượt đó hết (interrupted / turnComplete).
    // WebSocket giữ thứ tự nên nội dung của lượt MỚI luôn tới sau tín hiệu đó. KHÔNG mở lại theo
    // inputTranscription (transcript của câu cũ tới trễ sẽ làm audio cũ phát lại), cũng không theo sendText().
    const hasContent = !!(sc.modelTurn || sc.outputTranscription);
    const dropping = this.hushed || this.staleTurns() > 0;
    if (dropping) {
      this.staleSeen = Date.now();
      if (sc.interrupted || sc.turnComplete) {
        this.stale = Math.max(0, this.stale - 1);
        this.staleTail = !sc.turnComplete;
        this.hushOpen = false;
      } else if (this.hushed && hasContent) this.hushOpen = true;
    }
    const tail = !dropping && this.staleTail && !!sc.turnComplete && !hasContent;
    if (!dropping && (hasContent || sc.turnComplete)) this.staleTail = false;

    if (sc.interrupted && !dropping) {
      // Barge-in: dừng phát NGAY, giữ hình hiện tại. (Nếu đã ngắt tại máy thì đã im & đã báo rồi.)
      this.finalizeAnnie(true);
      this.playback?.interrupt();
      // Đang kể mà bị ngắt thì chỉ có thể do chính lời nhắc kể tiếp: vẫn giữ lượt.
      if (this.story) this.nudgeTail = true;
      else this.signal("interrupted");
    }

    const inText = sc.inputTranscription?.text;
    if (inText) {
      this.childHeard ||= !!inText.trim();
      if (this.childFinal) {
        this.childText = "";
        this.childFinal = false;
      }
      this.childText += inText;
      this.em.emit("transcript", { role: "child", text: this.childText, final: !!sc.inputTranscription?.finished });
      if (sc.inputTranscription?.finished) this.childFinal = true;
      // Theo lượt: bé còn đang nói (chưa bấm gửi) thì chưa sang "thinking"; endChildTurn() sẽ báo.
      if (!this.childTurn) this.signal("childSpoke");
    }

    const parts = dropping ? undefined : sc.modelTurn?.parts;
    if (parts) {
      for (const p of parts) {
        const d = p.inlineData;
        if (d?.data && (!d.mimeType || d.mimeType.startsWith("audio/"))) {
          this.finalizeChild();
          const pcm = this.trim.push(pcm16ToFloat32(base64ToPcm16(d.data)));
          if (!pcm.length) continue;
          this.openAnnie();
          this.spoken.addAudio(pcm.length / OUTPUT_SAMPLE_RATE);
          this.playback?.enqueue(pcm);
        }
      }
    }

    const outText = dropping ? undefined : sc.outputTranscription?.text;
    if (outText) {
      this.finalizeChild();
      this.openAnnie();
      // đôi khi lọt ký hiệu trình bày ("---", "**")
      this.spoken.addText(outText.replace(/[-*_#]{2,}/g, ""));
      this.showSpoken();
    }

    // Tin đóng của lượt cũ không được tính là Annie trả lời xong lượt mới.
    if (dropping || tail) {
      if (sc.turnComplete) this.finalizeAnnie();
      return;
    }

    if (sc.generationComplete) {
      this.spoken.finish();
      this.signal("generationComplete");
      if (this.story && !this.nudgeTail && this.seg.heard) {
        this.seg.done = true;
        this.storyBeat();
      }
    }

    // Ranh giới lượt của Live là các trường có cấu trúc (không có token "<end>"), xem gemini-live-notes.md §11.
    const reason = sc.turnCompleteReason as string | undefined;
    const needMore = sc.waitingForInput === true || reason === "NEED_MORE_INPUT";
    if (needMore) {
      // Model đoán bé chưa nói xong → KHÔNG chốt lượt của bé (giữ transcript đang dở), tiếp tục nghe.
      this.signal("waitingForInput");
      this.em.emit("waitingForChild", undefined);
    }
    if (reason === "MALFORMED_FUNCTION_CALL") {
      console.warn("[voice] turnCompleteReason MALFORMED_FUNCTION_CALL (giữ nguyên hình hiện tại)");
    } else if (reason && SAFETY_REASONS.has(reason)) {
      this.em.emit("safetyRedirect", undefined);
    }

    if (sc.turnComplete && this.owed && !(reason && SAFETY_REASONS.has(reason)) && this.answerEmpty(needMore)) return;

    if (sc.turnComplete) {
      if (!needMore) this.finalizeChild();
      this.finalizeAnnie();
      this.signal("turnComplete");
      if (this.story) {
        if (this.nudgeTail) this.nudgeTail = false;
        else if (this.seg.heard) {
          this.seg.done = true;
          this.seg.open = false;
          this.storyBeat();
        }
      }
    }
  }

  /** Annie đã đáp, hoặc bé đã làm việc khác: không còn nợ câu trả lời. */
  private settle() {
    this.owed = null;
    if (this.owedTimer) clearTimeout(this.owedTimer);
    this.owedTimer = null;
  }

  /** Lượt trống: câu chạm thì gửi lại một lần, câu nói thì xin bé nói lại. false = cứ kết thúc lượt như thường. */
  private answerEmpty(needMore: boolean): boolean {
    const owed = this.owed;
    if (!owed || !this.session || !this.open || this.childTurn) return false;
    const send = (text: string) => {
      voiceDebug({ kind: "turn", status: `lượt trống → ${text}` });
      this.session?.sendRealtimeInput({ text });
      this.signal("childSpoke");
    };
    if (owed.text !== null && !owed.retried) {
      owed.retried = true;
      send(owed.text);
      return true;
    }
    this.settle();
    if (owed.text === null && !this.childHeard) return false; // chỉ là tiếng ồn
    if (!needMore) {
      this.finalizeChild();
      send(NOT_HEARD_MESSAGE);
      return true;
    }
    // Có thể bé đang ngập ngừng: nhường bé nói nốt. Bé nói hay chạm gì thì settle() huỷ hẹn này.
    this.owedTimer = setTimeout(() => {
      this.owedTimer = null;
      if (!this.childTurn && this.machine.state === "listening" && this.session && this.open) {
        this.finalizeChild();
        send(NOT_HEARD_MESSAGE);
      }
    }, NOT_HEARD_WAIT_MS);
    return false;
  }

  private finalizeChild() {
    if (this.childFinal) return;
    this.childFinal = true;
    if (this.childText) this.em.emit("transcript", { role: "child", text: this.childText, final: true });
  }

  /** Có nội dung mới của Annie: mở phụ đề mới nếu lượt trước đã đóng. */
  private openAnnie() {
    this.settle();
    if (this.annieClosing) this.closeAnnie(this.spoken.text);
    if (this.annieFinal) {
      this.spoken.reset();
      this.annieShown = "";
      this.annieFinal = false;
      this.captionTimer ??= setInterval(() => this.showSpoken(), CAPTION_TICK_MS);
    }
    if (!this.story) return;
    // nội dung mới sau khi server đã sinh xong đoạn trước: chắc chắn là của lời mời mới
    this.nudgeTail = false;
    this.seg.heard = true;
    if (this.cueStep !== null) this.em.emit("focusStep", this.cueStep);
    this.cueStep = null;
  }

  /** Hiện phụ đề tới từ loa đang đọc. */
  private showSpoken() {
    if (this.annieFinal) return;
    const text = this.spoken.heard(this.playback?.bufferedSeconds ?? 0);
    if (this.annieClosing && !this.playback?.isPlaying) return this.closeAnnie(this.spoken.text);
    if (text === this.annieShown) return;
    this.annieShown = text;
    this.em.emit("transcript", { role: "annie", text, final: false });
    const step = this.story?.follow(text) ?? null;
    if (step !== null) this.em.emit("focusStep", step);
  }

  /** Lượt của Annie đã đóng. Loa còn đọc thì phụ đề chạy nốt; `cut`: bị ngắt, chỉ giữ phần bé đã nghe. */
  private finalizeAnnie(cut = false) {
    if (this.annieFinal) return;
    this.trim.reset();
    this.spoken.finish();
    if (cut) return this.closeAnnie(this.spoken.heard(this.playback?.bufferedSeconds ?? 0));
    this.annieClosing = true;
    this.showSpoken();
  }

  private closeAnnie(text: string) {
    this.annieFinal = true;
    this.annieClosing = false;
    if (this.captionTimer) clearInterval(this.captionTimer);
    this.captionTimer = null;
    if (!text) return;
    this.story?.follow(text);
    this.em.emit("transcript", { role: "annie", text, final: true });
  }

  private fail(err: VoiceError) {
    if (this.stopped) return;
    this.generation++;
    this.stopped = true;
    this.teardown();
    this.signal("error");
    this.em.emit("error", { code: err.code, message: err.message });
  }

  private teardown() {
    this.open = false;
    this.capture?.stop();
    this.capture = null;
    try {
      this.session?.close();
    } catch {
      /* ignore */
    }
    this.session = null;
    this.playback?.clear();
    this.playback = null;
    this.output?.close();
    this.output = null;
    this.stale = 0;
    this.staleTail = false;
    this.hushed = this.hushOpen = false;
    this.visualCallId = null;
    this.goAwayPending = false;
    this.freshTried = false;
    this.connSeq++;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.preroll = [];
    this.pendingTexts = [];
    this.flushedWholeTurn = false;
    this.childTurn = this.turnStartPending = this.turnEndPending = false;
    this.clearTurnTimer();
    this.settle();
    this.childText = "";
    this.childFinal = this.annieFinal = true;
    this.annieClosing = false;
    if (this.captionTimer) clearInterval(this.captionTimer);
    this.captionTimer = null;
    this.spoken.reset();
    this.trim.reset();
    this.resumeHandle = undefined;
    this.reconnects = 0;
  }

  private signal(s: VoiceSignal) {
    const prev = this.machine.state;
    if (s === "interrupted" || s === "resumed" || s === "error" || s === "stop") {
      this.dropStory();
    }
    if (s === "resumed") {
      this.stale = 0;
      this.staleTail = false;
    }
    this.machine = reduceVoice(this.machine, s);
    if (this.machine.state !== prev) {
      if (this.machine.state === "listening" && (prev === "speaking" || prev === "thinking")) this.guardUntil = Date.now() + 400;
      this.em.emit("state", this.machine.state);
      if (this.machine.state === "listening") this.maybeRotateConnection();
    }
  }
}

function stopTracks(stream: MediaStream) {
  for (const t of stream.getTracks()) {
    try {
      t.stop();
    } catch {
      /* ignore */
    }
  }
}

/** true nếu quyền mic đã cấp sẵn (không hiện hộp thoại) → mở WebSocket song song được. Không rõ → false. */
async function micPermissionGranted(): Promise<boolean> {
  try {
    const perms = (globalThis.navigator as Navigator | undefined)?.permissions;
    if (!perms?.query) return false;
    const st = await perms.query({ name: "microphone" as PermissionName });
    return st.state === "granted";
  } catch {
    return false;
  }
}

function classify(err: unknown): VoiceError {
  if (err instanceof VoiceError) return err;
  if (err instanceof MicDeniedError) return new VoiceError("mic_denied", err.message);
  return new VoiceError("unknown", (err as Error)?.message ?? String(err));
}
