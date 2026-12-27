"use client";
/**
 * Phiên theo lượt, thay Gemini Live: gửi một lượt của bé tới /api/turn, nhận trọn kịch bản rồi tự phát.
 * Hình đổi bước đúng lúc đoạn lời của bước đó bắt đầu phát, nên không cần đoán nhịp như story.ts.
 * Khen, gợi ý và đọc lại câu đố đã có sẵn trong kịch bản: không gọi AI.
 */
import { createLessonVoice, type LessonVoice } from "@/lessons/voice";
import { annieBrowserSpeaker } from "@/voice/browserVoice";
import { MicDeniedError, requestMic, startCapture, type MicCapture } from "@/voice/capture";
import { CHILD_NO_SPEECH_MS } from "@/voice/config";
import { VoiceEmitter } from "@/voice/emitter";
import { parseQuizMessage, parseQuizRepeat } from "@/voice/mockScript";
import { pcm16ToBase64 } from "@/voice/pcm";
import { SilenceDetector } from "@/voice/silence";
import { quizBridge } from "@/voice/story";
import type { StartOptions, VoiceEvents, VoiceSession, VoiceState } from "@/voice/types";
import { compileStage } from "@proannie/edukit/stage";
import { FILLERS, LINES } from "@/packs/core";
import { allClips } from "@/packs/registry";
import type { TurnScript } from "@/packs/types";
import { TURN_MAX_SAMPLES, type TurnReply, type TurnScene } from "./protocol";

const FILLER_AFTER_MS = 1200;
const REST_MS = 500;
/** Phụ đề chạy theo giọng: chừng ngần này ký tự mỗi giây. */
const CAPTION_CPS = 14;

export interface TurnSessionOptions {
  voice?: LessonVoice;
  fetchImpl?: typeof fetch;
}

export class TurnVoiceSession implements VoiceSession {
  readonly mode = "live" as const;
  private readonly em = new VoiceEmitter();
  private readonly voice: LessonVoice;
  private readonly fetchImpl: typeof fetch;
  private state: VoiceState = "idle";
  /** Đổi mỗi khi bỏ việc đang làm: kết quả tới muộn đều bị bỏ. */
  private run = 0;
  private abort: AbortController | null = null;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private script: TurnScript | null = null;
  /** Câu trả lời ngắn vừa rồi, để máy chủ hiểu "nó" trong câu sau. Có cảnh thì theo cảnh. */
  private last: { question: string; answer: string } | null = null;
  private at = 0;
  private quizAsked = false;
  private fillers = 0;
  private ctx: AudioContext | null = null;
  private mic: MicCapture | null = null;
  private opening: Promise<void> | null = null;
  private frames: Int16Array[] | null = null;
  private size = 0;
  private silence = new SilenceDetector();
  private turnTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(opts: TurnSessionOptions = {}) {
    this.voice = opts.voice ?? createLessonVoice({ clips: allClips() });
    annieBrowserSpeaker(); // nạp danh sách giọng sớm, để câu đầu tiên không phải chờ
    this.fetchImpl = opts.fetchImpl ?? ((...a) => fetch(...a));
  }

  on<K extends keyof VoiceEvents>(ev: K, cb: (p: VoiceEvents[K]) => void): () => void {
    return this.em.on(ev, cb);
  }

  async start(opts: StartOptions = {}): Promise<void> {
    if (this.state === "idle" || this.state === "error") this.set("listening");
    if (opts.mic === false || this.mic) return;
    const opened = (this.opening ??= this.openMic().finally(() => (this.opening = null)));
    try {
      await opened;
    } catch (e) {
      if (opts.waitMic === false && !this.frames) return;
      this.cancelChildTurn();
      this.set("error");
      this.em.emit("error", { code: e instanceof MicDeniedError ? "mic_denied" : "unknown", message: String((e as Error)?.message ?? e) });
    }
  }

  private async openMic() {
    const ctx = (this.ctx ??= new AudioContext());
    void ctx.resume().catch(() => {});
    const stream = await requestMic();
    const mic = await startCapture(ctx, stream, (pcm) => this.onMic(pcm));
    if (this.state === "idle") mic.stop();
    else this.mic = mic;
  }

  stop(): void {
    this.drop();
    this.cancelChildTurn();
    this.mic?.stop();
    this.mic = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.set("idle");
  }

  interrupt(): void {
    if (this.state !== "speaking" && this.state !== "thinking") return;
    this.drop();
    this.em.emit("interrupted", undefined);
    this.set("listening");
  }

  beginChildTurn(): void {
    if (this.frames) return;
    this.interrupt();
    this.frames = [];
    this.size = 0;
    this.silence.reset();
    this.turnTimer = setTimeout(() => !this.silence.heardSpeech && this.cancelChildTurn(), CHILD_NO_SPEECH_MS);
    this.em.emit("childTurn", true);
  }

  endChildTurn(): void {
    const { frames, size } = this;
    const spoke = this.silence.heardSpeech;
    this.cancelChildTurn();
    if (!frames || !spoke) return;
    const pcm = new Int16Array(Math.min(size, TURN_MAX_SAMPLES));
    let at = 0;
    for (const f of frames) {
      if (at >= pcm.length) break;
      const part = f.subarray(0, pcm.length - at);
      pcm.set(part, at);
      at += part.length;
    }
    void this.askServer({ pcm: pcm16ToBase64(pcm) });
  }

  cancelChildTurn(): void {
    if (!this.frames) return;
    this.frames = null;
    if (this.turnTimer) clearTimeout(this.turnTimer);
    this.em.emit("childTurn", false);
  }

  private onMic(pcm: Int16Array) {
    if (!this.frames) return;
    this.frames.push(pcm);
    this.size += pcm.length;
    if (this.silence.push(pcm) || this.size >= TURN_MAX_SAMPLES) this.endChildTurn();
  }

  sendText(text: string): void {
    const t = text.trim();
    if (!t) return;
    if (this.state === "idle" || this.state === "error") this.set("listening");
    this.drop();
    const quiz = parseQuizMessage(t);
    if (quiz?.correct) this.quizAsked = false;
    if (quiz) return void this.speakAll([quiz.correct ? (this.script?.praise ?? "Đúng rồi!") : (this.script?.hint ?? "Bé thử lại nhé!")]);
    const again = parseQuizRepeat(t);
    if (again) return void this.speakAll([again]);
    const label = /^\[Bé chạm: (.+)\]$/.exec(t)?.[1];
    if (label) return void this.speakAll([label]);
    this.em.emit("transcript", { role: "child", text: t, final: true });
    void this.askServer({ text: t });
  }

  private scene(): TurnScene | undefined {
    const plan = this.script?.plan;
    if (!plan) return undefined;
    const choices = this.quizAsked ? (compileStage(plan)?.quiz?.choices ?? []).map((c) => c.label) : [];
    return { topic: plan.topic, steps: plan.steps ?? [], at: this.at, ...(plan.quiz && choices.length ? { quiz: { question: plan.quiz.question, choices } } : {}) };
  }

  private async askServer(body: { text: string } | { pcm: string }) {
    this.drop();
    const run = this.run;
    this.set("thinking");
    this.abort = new AbortController();
    let filler: Promise<void> | null = null;
    const wait = this.later(FILLER_AFTER_MS, () => (filler = this.say(FILLERS[this.fillers++ % FILLERS.length]!)));
    let reply: TurnReply | null = null;
    try {
      const noVoice = !(await annieBrowserSpeaker()?.voiceName());
      const r = await this.fetchImpl("/api/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, scene: this.scene(), last: this.last ?? undefined, ...(noVoice && { noVoice }) }), signal: this.abort.signal });
      if (r.ok) reply = (await r.json()) as TurnReply;
    } catch {
      /* mạng lỗi hoặc đã bỏ */
    }
    clearTimeout(wait);
    if (run !== this.run) return;
    if (process.env.NODE_ENV === "development" && reply) console.info("[turn]", JSON.stringify(reply.stats));
    await filler;
    if (run !== this.run) return;
    if (reply && "pcm" in body && reply.heard) this.em.emit("transcript", { role: "child", text: reply.heard, final: true });
    if (!reply) return this.speakAll([LINES.trouble]);
    if (reply.kind === "script") return this.perform(reply.script);
    if (reply.kind === "answer") {
      const right = compileStage(this.script!.plan)?.quiz?.choices[reply.index]?.correct;
      if (right) this.quizAsked = false;
      return this.speakAll([right ? this.script!.praise : this.script!.hint]);
    }
    if (reply.kind === "short") {
      this.script = null;
      this.quizAsked = false;
      this.last = { question: reply.question, answer: reply.say };
      this.em.emit("shortAnswer", { question: reply.question });
      return this.speakAll([reply.say]);
    }
    if (reply.redirect) this.em.emit("safetyRedirect", undefined);
    if (reply.step) this.em.emit("focusStep", (this.at = reply.step));
    return this.speakAll([reply.say]);
  }

  private async perform(script: TurnScript) {
    const run = this.run;
    const alive = () => run === this.run;
    this.script = script;
    this.last = null;
    this.quizAsked = false;
    this.em.emit("showVisual", script.plan);
    this.em.emit("focusStep", (this.at = 1));
    await this.say(script.opener);
    for (const [i, text] of script.segments.entries()) {
      if (!alive()) return;
      this.em.emit("focusStep", (this.at = i + 1));
      await this.say(text);
    }
    const quiz = script.plan.quiz;
    if (alive() && quiz) {
      await this.rest(REST_MS);
      if (alive()) await this.say(quizBridge(quiz.question));
      if (alive()) await this.rest(REST_MS);
      this.quizAsked = true;
      if (alive()) await this.say(quiz.question);
    }
    if (alive()) this.set("listening");
  }

  private async speakAll(lines: string[]) {
    const run = this.run;
    for (const l of lines) if (run === this.run) await this.say(l);
    if (run === this.run) this.set("listening");
  }

  /** Xong khi loa đọc hết; bị ngắt thì không bao giờ xong (mọi nơi gọi đều kiểm `run`). */
  private say(text: string): Promise<void> {
    const run = this.run;
    this.set("speaking");
    const words = text.split(" ");
    const began = Date.now();
    const show = (final: boolean) => {
      const chars = ((Date.now() - began) / 1000) * CAPTION_CPS;
      let shown = words[0]!;
      for (const w of words.slice(1)) if (final || shown.length < chars) shown += ` ${w}`;
      this.em.emit("transcript", { role: "annie", text: shown, final });
    };
    show(false);
    const tick = setInterval(() => (run === this.run ? show(false) : clearInterval(tick)), 150);
    return new Promise((resolve) =>
      this.voice.say(text, () => {
        clearInterval(tick);
        if (run !== this.run) return;
        show(true);
        resolve();
      }),
    );
  }

  private rest(ms: number): Promise<void> {
    return new Promise((r) => this.later(ms, r));
  }

  private later(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
    return t;
  }

  private drop() {
    this.run++;
    this.abort?.abort();
    this.abort = null;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.voice.stop();
  }

  private set(s: VoiceState) {
    if (this.state === s) return;
    this.state = s;
    this.em.emit("state", s);
  }
}
