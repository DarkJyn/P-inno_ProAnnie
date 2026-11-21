/**
 * Phiên Gemini Live thật (chỉ chạy trên trình duyệt). Kết nối thẳng tới Google bằng ephemeral
 * token — audio không đi qua server của mình.
 *
 * Tối ưu độ trễ:
 * - AudioContext tạo đồng bộ trong start() (user gesture) → không bị chặn autoplay.
 * - Xin mic, lấy token (nếu cần) và mở WebSocket chạy SONG SONG.
 * - Mic bắt đầu thu ngay khi được cấp quyền; audio trước lúc WS mở được đệm (≤ 2 s) rồi xả.
 * - Chunk 20 ms, không đệm thêm; phát audio ra theo từng chunk ngay khi tới (gapless).
 * - toolResponse trả ngay; tool NON_BLOCKING nên model không dừng nói.
 */
import { GoogleGenAI, type LiveServerMessage, type Session } from "@google/genai";
import type { LiveTokenResponse } from "@proannie/contracts";
import { MicDeniedError, requestMic, startCapture, type MicCapture } from "./capture";
import { MicGate } from "./bargeIn";
import {
  BARGE_IN_MODE,
  INPUT_MIME_TYPE,
  LIVE_API_VERSION,
  OUTPUT_SAMPLE_RATE,
  buildLiveConnectConfig,
  type BargeInMode,
} from "./config";
import { VoiceEmitter } from "./emitter";
import { base64ToPcm16, pcm16ToBase64, pcm16ToFloat32 } from "./pcm";
import { createAnnieOutput, type AnnieOutput } from "./output";
import { PlaybackQueue, type AudioContextLike } from "./playback";
import { initialMachine, reduceVoice, type VoiceMachine, type VoiceSignal } from "./state";
import { handleToolCall } from "./toolCalls";
import type { VoiceErrorCode, VoiceEvents, VoiceSession } from "./types";

type LiveToken = Extract<LiveTokenResponse, { mock: false }>;

export const LIVE_TOKEN_URL = "/api/live-token";
const PREROLL_MAX_CHUNKS = 100; // 100 × 20 ms = 2 s
const TOKEN_SAFETY_MS = 5000;
const MAX_RECONNECTS = 3;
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

export interface LiveSessionOptions {
  /** Mặc định BARGE_IN_MODE (env NEXT_PUBLIC_BARGE_IN_MODE). */
  bargeInMode?: BargeInMode;
}

export class LiveVoiceSession implements VoiceSession {
  readonly mode = "live" as const;
  private readonly em = new VoiceEmitter();
  private readonly gate: MicGate;
  /** Bé chạm để ngắt lời → bỏ phần audio/lời còn lại của lượt hiện tại tới khi server kết thúc lượt. */
  private dropModelTurn = false;
  private output: AnnieOutput | null = null;
  private machine: VoiceMachine = initialMachine;

  private token: LiveToken | null;
  private tokenUsed = false;
  private resumeHandle: string | undefined;
  private reconnects = 0;

  private ctx: AudioContext | null = null;
  private playback: PlaybackQueue | null = null;
  private capture: MicCapture | null = null;
  private session: Session | null = null;
  private open = false;
  private stopped = true;
  private generation = 0;

  private preroll: Int16Array[] = [];
  private pendingTexts: string[] = [];

  private childText = "";
  private childFinal = true;
  private annieText = "";
  private annieFinal = true;

  constructor(token: LiveToken | null, opts: LiveSessionOptions = {}) {
    this.token = token;
    this.gate = new MicGate(opts.bargeInMode ?? BARGE_IN_MODE);
  }

  get bargeInMode(): BargeInMode {
    return this.gate.mode;
  }

  on<K extends keyof VoiceEvents>(ev: K, cb: (p: VoiceEvents[K]) => void): () => void {
    return this.em.on(ev, cb);
  }

  async start(): Promise<void> {
    if (!this.stopped) return;
    this.stopped = false;
    const gen = ++this.generation;
    this.signal("start");

    // --- Đồng bộ, trong user gesture ---
    const ctx = new AudioContext({ latencyHint: "interactive" });
    this.ctx = ctx;
    void ctx.resume().catch(() => {});
    // Phát qua <audio> để AEC của trình duyệt có tín hiệu tham chiếu (xem output.ts).
    this.output = createAnnieOutput(ctx, (dest) => this.playback?.setDestination(dest));
    this.playback = new PlaybackQueue(ctx as unknown as AudioContextLike, {
      sampleRate: OUTPUT_SAMPLE_RATE,
      destination: this.output.destination,
      onPlayingChange: (p) => this.signal(p ? "audioStart" : "audioDrained"),
      onInterrupted: () => this.em.emit("interrupted", undefined),
    });

    // --- Song song: mic ‖ token → WebSocket ---
    const micTask = requestMic().then(async (stream) => {
      if (gen !== this.generation) {
        for (const t of stream.getTracks()) t.stop();
        return;
      }
      this.capture = await startCapture(ctx, stream, (pcm) => this.onMic(pcm));
      if (gen !== this.generation) this.capture.stop();
    });
    const connTask = this.ensureToken().then((tok) => this.connect(tok, gen));

    const [mic, conn] = await Promise.allSettled([micTask, connTask]);
    if (gen !== this.generation) return;
    const failed = mic.status === "rejected" ? mic : conn.status === "rejected" ? conn : null;
    if (failed) {
      this.fail(classify(failed.reason));
      return;
    }
    this.signal("connected");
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
    if (this.machine.state !== "speaking") return;
    this.dropModelTurn = true;
    this.playback?.clear();
    this.finalizeAnnie();
    this.em.emit("interrupted", undefined);
    this.signal("interrupted");
  }

  sendText(text: string): void {
    const t = text.trim();
    if (!t) return;
    if (this.session && this.open) this.session.sendRealtimeInput({ text: t });
    else this.pendingTexts.push(t);
  }

  // ---------------------------------------------------------------- internals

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
    const ai = new GoogleGenAI({ apiKey: tok.token, httpOptions: { apiVersion: LIVE_API_VERSION } });
    this.tokenUsed = true;
    let session: Session;
    try {
      session = await ai.live.connect({
        model: tok.model,
        config: buildLiveConnectConfig({ resumeHandle: this.resumeHandle }),
        callbacks: {
          onmessage: (m) => {
            if (gen === this.generation) this.onMessage(m);
          },
          onerror: (e) => {
            if (gen === this.generation && !this.stopped) console.warn("[voice] live error", e);
          },
          onclose: (e) => {
            if (gen === this.generation) this.onClose(e, tok, gen);
          },
        },
      });
    } catch (err) {
      throw new VoiceError("network", `Không kết nối được Gemini Live: ${(err as Error)?.message ?? err}`);
    }
    if (gen !== this.generation) {
      session.close();
      return;
    }
    this.session = session;
    this.open = true;
    for (const pcm of this.preroll) this.sendAudio(pcm);
    this.preroll = [];
    for (const t of this.pendingTexts) session.sendRealtimeInput({ text: t });
    this.pendingTexts = [];
  }

  private onClose(e: CloseEvent | undefined, tok: LiveToken, gen: number) {
    this.open = false;
    this.session = null;
    if (this.stopped) return;
    // Kết nối WS chỉ sống ~10 phút → nối lại bằng resumption handle (dùng lại token cũ).
    if (this.resumeHandle && this.reconnects < MAX_RECONNECTS) {
      this.reconnects++;
      this.connect(tok, gen)
        .then(() => {
          this.reconnects = 0;
        })
        .catch((err) => this.fail(classify(err)));
      return;
    }
    const reason = e?.reason ? ` (${e.reason})` : "";
    this.fail(new VoiceError("network", `Mất kết nối với Annie${reason}.`));
  }

  private onMic(pcm: Int16Array) {
    // Barge-in "tap": Annie đang nói → bỏ khung mic (không gửi, không đệm).
    if (!this.gate.open) return;
    if (this.session && this.open) this.sendAudio(pcm);
    else {
      this.preroll.push(pcm);
      if (this.preroll.length > PREROLL_MAX_CHUNKS) this.preroll.shift();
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
    const upd = m.sessionResumptionUpdate;
    if (upd?.resumable && upd.newHandle) this.resumeHandle = upd.newHandle;

    if (m.toolCall) {
      handleToolCall(
        m.toolCall,
        {
          showVisual: (plan) => this.em.emit("showVisual", plan),
          focusStep: (step) => this.em.emit("focusStep", step),
        },
        (functionResponses) =>
          this.session?.sendToolResponse({
            functionResponses: functionResponses as unknown as Parameters<Session["sendToolResponse"]>[0]["functionResponses"],
          }),
      );
    }

    const sc = m.serverContent;
    if (!sc) return;

    // Đã ngắt lời tại máy: bỏ audio + lời còn lại của lượt đó, tới khi server kết thúc/ngắt lượt
    // hoặc bé bắt đầu nói (lượt mới).
    const dropping = this.dropModelTurn;
    if (dropping && (sc.interrupted || sc.turnComplete || sc.inputTranscription?.text)) this.dropModelTurn = false;

    if (sc.interrupted && !dropping) {
      // Barge-in: dừng phát NGAY, giữ hình hiện tại. (Nếu đã ngắt tại máy thì đã im & đã báo rồi.)
      this.playback?.interrupt();
      this.finalizeAnnie();
      this.signal("interrupted");
    }

    const inText = sc.inputTranscription?.text;
    if (inText) {
      if (this.childFinal) {
        this.childText = "";
        this.childFinal = false;
      }
      this.childText += inText;
      this.em.emit("transcript", { role: "child", text: this.childText, final: !!sc.inputTranscription?.finished });
      if (sc.inputTranscription?.finished) this.childFinal = true;
      this.signal("childSpoke");
    }

    const parts = dropping ? undefined : sc.modelTurn?.parts;
    if (parts) {
      for (const p of parts) {
        const d = p.inlineData;
        if (d?.data && (!d.mimeType || d.mimeType.startsWith("audio/"))) {
          this.finalizeChild();
          this.playback?.enqueue(pcm16ToFloat32(base64ToPcm16(d.data)));
        }
      }
    }

    const outText = dropping ? undefined : sc.outputTranscription?.text;
    if (outText) {
      this.finalizeChild();
      if (this.annieFinal) {
        this.annieText = "";
        this.annieFinal = false;
      }
      this.annieText += outText;
      this.em.emit("transcript", { role: "annie", text: this.annieText, final: false });
    }

    if (sc.generationComplete) this.signal("generationComplete");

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

    if (sc.turnComplete) {
      if (!needMore) this.finalizeChild();
      this.finalizeAnnie();
      this.signal("turnComplete");
    }
  }

  private finalizeChild() {
    if (this.childFinal) return;
    this.childFinal = true;
    if (this.childText) this.em.emit("transcript", { role: "child", text: this.childText, final: true });
  }

  private finalizeAnnie() {
    if (this.annieFinal) return;
    this.annieFinal = true;
    if (this.annieText) this.em.emit("transcript", { role: "annie", text: this.annieText, final: true });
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
    this.dropModelTurn = false;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.preroll = [];
    this.pendingTexts = [];
    this.childText = this.annieText = "";
    this.childFinal = this.annieFinal = true;
    this.resumeHandle = undefined;
    this.reconnects = 0;
  }

  private signal(s: VoiceSignal) {
    const prev = this.machine.state;
    this.machine = reduceVoice(this.machine, s);
    this.gate.setAnnieSpeaking(this.machine.state === "speaking");
    if (this.machine.state !== prev) this.em.emit("state", this.machine.state);
  }
}

function classify(err: unknown): VoiceError {
  if (err instanceof VoiceError) return err;
  if (err instanceof MicDeniedError) return new VoiceError("mic_denied", err.message);
  return new VoiceError("unknown", (err as Error)?.message ?? String(err));
}
