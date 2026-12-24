// @vitest-environment node
/**
 * Vòng đời LiveVoiceSession với SDK + mic giả: start/stop, lỗi mic/AudioContext, rò mic,
 * nối lại (resume / goAway / token hết hạn), audioStreamEnd, toolCallCancellation.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  connect: vi.fn(),
  requestMic: vi.fn(),
  startCapture: vi.fn(),
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    live = { connect: h.connect };
  },
}));

vi.mock("@/voice/capture", async (orig) => ({
  ...(await orig<typeof import("@/voice/capture")>()),
  requestMic: h.requestMic,
  startCapture: h.startCapture,
}));

import { MicDeniedError } from "@/voice/capture";
import { LiveVoiceSession, STALE_TURN_MS, STORY_GAP_MS, TURN_CLOSE_MS } from "@/voice/liveSession";
import { NOT_HEARD_MESSAGE, NOT_HEARD_WAIT_MS } from "@/voice/config";
import { BRIDGE_REST_MS, QUIZ_REST_MS } from "@/voice/story";

const TOKEN = { mock: false as const, token: "auth_tokens/a", model: "m", expiresAt: new Date(Date.now() + 60_000).toISOString() };

interface FakeSocket {
  sendRealtimeInput: ReturnType<typeof vi.fn>;
  sendClientContent: ReturnType<typeof vi.fn>;
  sendToolResponse: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  cb: { onmessage(m: unknown): void; onclose(e?: unknown): void; onerror(e: unknown): void };
  config: { sessionResumption?: { handle?: string } };
  token: string;
}

let sockets: FakeSocket[];

class FakeAudioContext {
  currentTime = 0;
  sampleRate = 48000;
  destination = {};
  resume = vi.fn(async () => {});
  close = vi.fn(async () => {});
  createBuffer(_c: number, len: number) {
    const d = new Float32Array(len);
    return { getChannelData: () => d };
  }
  createBufferSource() {
    return { buffer: null, onended: null, connect() {}, start() {}, stop() {}, disconnect() {} };
  }
}

function fakeStream() {
  const track = { stop: vi.fn() };
  return { track, stream: { getTracks: () => [track] } };
}

function socketFactory(opts: { hold?: boolean } = {}) {
  const pending: Array<() => void> = [];
  h.connect.mockImplementation((args: { config: FakeSocket["config"]; callbacks: FakeSocket["cb"] }) => {
    const s: FakeSocket = {
      sendRealtimeInput: vi.fn(),
      sendClientContent: vi.fn(),
      sendToolResponse: vi.fn(),
      close: vi.fn(),
      cb: args.callbacks,
      config: args.config,
      token: "",
    };
    sockets.push(s);
    if (!opts.hold) return Promise.resolve(s);
    return new Promise((res) => pending.push(() => res(s)));
  });
  return { release: () => pending.splice(0).forEach((f) => f()) };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function track(s: LiveVoiceSession) {
  const states: string[] = [];
  const errors: { code: string }[] = [];
  let cancelled = 0;
  s.on("state", (x) => states.push(x));
  s.on("error", (e) => errors.push(e));
  s.on("visualCancelled", () => cancelled++);
  return { states, errors, cancelled: () => cancelled };
}

beforeEach(() => {
  sockets = [];
  h.connect.mockReset();
  h.requestMic.mockReset();
  h.startCapture.mockReset();
  vi.stubGlobal("AudioContext", FakeAudioContext);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function started(_label?: string) {
  socketFactory();
  const { stream, track: t } = fakeStream();
  h.requestMic.mockResolvedValue(stream);
  let onChunk: (p: Int16Array) => void = () => {};
  const cap = { stop: vi.fn() };
  h.startCapture.mockImplementation(async (_c: unknown, _s: unknown, cb: (p: Int16Array) => void) => {
    onChunk = cb;
    return cap;
  });
  const s = new LiveVoiceSession(TOKEN);
  const ev = track(s);
  await s.start();
  return { s, ev, mic: (p = new Int16Array(320)) => onChunk(p), cap, micTrack: t, sock: () => sockets.at(-1)! };
}

const audioMsg = { serverContent: { modelTurn: { parts: [{ inlineData: { data: "AAAA", mimeType: "audio/pcm;rate=24000" } }] } } };

describe("start(): lỗi & rò mic (#13, #14, #6)", () => {
  it("#13 mic bị từ chối → mic_denied, KHÔNG mở WebSocket", async () => {
    socketFactory();
    h.requestMic.mockRejectedValue(new MicDeniedError("Bé chưa cho phép dùng micro."));
    const s = new LiveVoiceSession(TOKEN);
    const ev = track(s);
    await s.start();
    await flush();
    expect(ev.errors.map((e) => e.code)).toEqual(["mic_denied"]);
    expect(ev.states.at(-1)).toBe("error");
    expect(h.connect).not.toHaveBeenCalled();
  });

  it("#13 quyền mic đã cấp (mở song song) nhưng mic hỏng → báo lỗi ngay, đóng phiên tới muộn", async () => {
    vi.stubGlobal("navigator", { permissions: { query: async () => ({ state: "granted" }) } });
    const { release } = socketFactory({ hold: true });
    h.requestMic.mockRejectedValue(new MicDeniedError("Không tìm thấy micro."));
    const s = new LiveVoiceSession(TOKEN);
    const ev = track(s);
    await s.start(); // không chờ WebSocket
    expect(ev.errors.map((e) => e.code)).toEqual(["mic_denied"]);
    release();
    await flush();
    expect(sockets).toHaveLength(1);
    expect(sockets[0]!.close).toHaveBeenCalled();
  });

  it("#14 new AudioContext ném lỗi → state error + error unknown, start() không reject", async () => {
    vi.stubGlobal(
      "AudioContext",
      class {
        constructor() {
          throw new Error("no audio");
        }
      },
    );
    const s = new LiveVoiceSession(TOKEN);
    const ev = track(s);
    await expect(s.start()).resolves.toBeUndefined();
    expect(ev.states.at(-1)).toBe("error");
    expect(ev.errors.map((e) => e.code)).toEqual(["unknown"]);
    expect(h.requestMic).not.toHaveBeenCalled();
  });

  it("#6 startCapture ném lỗi → dừng track mic", async () => {
    socketFactory();
    const { stream, track: t } = fakeStream();
    h.requestMic.mockResolvedValue(stream);
    h.startCapture.mockRejectedValue(new Error("worklet failed"));
    const s = new LiveVoiceSession(TOKEN);
    const ev = track(s);
    await s.start();
    expect(t.stop).toHaveBeenCalled();
    expect(ev.states.at(-1)).toBe("error");
  });

  it("#6 capture của phiên cũ tới muộn sau stop() → bị dừng, không gán vào phiên", async () => {
    socketFactory();
    const { stream } = fakeStream();
    h.requestMic.mockResolvedValue(stream);
    const cap = { stop: vi.fn() };
    let resolveCap: (c: typeof cap) => void = () => {};
    h.startCapture.mockImplementation(() => new Promise((r) => (resolveCap = r)));
    const s = new LiveVoiceSession(TOKEN);
    const p = s.start();
    await flush();
    s.stop();
    resolveCap(cap);
    await p;
    await flush();
    expect(cap.stop).toHaveBeenCalled();
    expect((s as unknown as { capture: unknown }).capture).toBeNull();
  });
});

describe("hỏi bằng cú chạm không chờ mic", () => {
  it("hộp xin mic còn treo → vẫn nối và gửi câu hỏi", async () => {
    socketFactory();
    h.requestMic.mockReturnValue(new Promise(() => {}));
    const s = new LiveVoiceSession(TOKEN);
    const ev = track(s);
    void s.start({ waitMic: false });
    s.sendText("Vì sao trời mưa?");
    await flush();
    await flush();
    expect(sockets[0]!.sendRealtimeInput).toHaveBeenCalledWith({ text: "Vì sao trời mưa?" });
    expect(ev.states.at(-1)).toBe("thinking");
  });

  it("mic bị từ chối → Annie vẫn trả lời; bé bấm cốc để nói thì mới báo", async () => {
    socketFactory();
    h.requestMic.mockRejectedValue(new MicDeniedError("không cho"));
    const s = new LiveVoiceSession(TOKEN);
    const ev = track(s);
    await s.start({ waitMic: false });
    await flush();
    expect(ev.errors).toEqual([]);
    expect(ev.states.at(-1)).toBe("listening");
    s.beginChildTurn();
    expect(ev.errors.map((e) => e.code)).toEqual(["mic_denied"]);
  });
});

describe("dropModelTurn (#2)", () => {
  it("ngắt lời sau khi server đã generationComplete → lượt mới từ sendText (quiz) vẫn có tiếng", async () => {
    const { s, sock } = await started("tap");
    const enqueue = vi.spyOn((s as unknown as { playback: { enqueue(x: Float32Array): void } }).playback, "enqueue");
    sock().cb.onmessage(audioMsg);
    sock().cb.onmessage({ serverContent: { generationComplete: true, turnComplete: true } });
    s.interrupt(); // server đã xong lượt; chỉ còn audio đệm tại máy
    s.sendText("[Bé chọn: 5 — đúng]");
    enqueue.mockClear();
    sock().cb.onmessage(audioMsg);
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it("ngắt lời sau turnComplete → lượt nói kế tiếp có audio ngay cả khi chưa có inputTranscription", async () => {
    const { s, sock } = await started("tap");
    const enqueue = vi.spyOn((s as unknown as { playback: { enqueue(x: Float32Array): void } }).playback, "enqueue");
    sock().cb.onmessage(audioMsg);
    sock().cb.onmessage({ serverContent: { turnComplete: true } });
    s.interrupt();
    s.beginChildTurn(); // VAD tắt: lượt mới luôn do bé mở
    enqueue.mockClear();
    sock().cb.onmessage(audioMsg);
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it("bé bảo thôi (về nhà) giữa hai lượt kể → lượt kể tiếp sau tool bị nuốt, tới khi bé hỏi câu khác", async () => {
    const { s, sock, ev } = await started("tap");
    const enqueue = vi.spyOn((s as unknown as { playback: { enqueue(x: Float32Array): void } }).playback, "enqueue");
    const said: string[] = [];
    s.on("transcript", (t) => t.role === "annie" && said.push(t.text));
    // Lượt mở đầu xong, đang "listening" trong lúc Gemini soạn lượt kể tiếp.
    sock().cb.onmessage({ serverContent: { turnComplete: true } });
    expect(ev.states.at(-1)).toBe("listening");
    s.interrupt();
    enqueue.mockClear();
    sock().cb.onmessage(audioMsg);
    sock().cb.onmessage({ serverContent: { outputTranscription: { text: "Nắng làm nước" } } });
    expect(enqueue).not.toHaveBeenCalled();
    expect(said).toEqual([]);
    // Bé hỏi câu khác khi lượt cũ còn chảy dở: phần cũ vẫn bị bỏ, câu mới có tiếng.
    s.sendText("3 cộng 2 bằng mấy?");
    sock().cb.onmessage(audioMsg);
    expect(enqueue).not.toHaveBeenCalled();
    sock().cb.onmessage({ serverContent: { interrupted: true } });
    sock().cb.onmessage(audioMsg);
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it("ngắt lời giữa lượt rồi sendText → không bị câm ở lượt mới", async () => {
    const { s, sock } = await started("tap");
    const pb = (s as unknown as { playback: { enqueue(x: Float32Array): void } }).playback;
    const enqueue = vi.spyOn(pb, "enqueue");
    sock().cb.onmessage(audioMsg);
    s.interrupt();
    s.sendText("[Bé chọn: 4 — sai]");
    sock().cb.onmessage({ serverContent: { interrupted: true } }); // sendClientContent ngắt lượt cũ
    enqueue.mockClear();
    sock().cb.onmessage(audioMsg);
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it("lượt nói: audio mở đầu của lượt mới không bị bỏ khi inputTranscription tới muộn", async () => {
    const { s, sock } = await started("tap");
    const enqueue = vi.spyOn((s as unknown as { playback: { enqueue(x: Float32Array): void } }).playback, "enqueue");
    sock().cb.onmessage(audioMsg);
    s.interrupt(); // giữa lượt → bỏ phần còn lại
    sock().cb.onmessage(audioMsg);
    expect(enqueue).toHaveBeenCalledTimes(1); // phần cũ bị bỏ
    s.beginChildTurn();
    sock().cb.onmessage({ serverContent: { interrupted: true } }); // server thấy lượt của bé → hết lượt cũ
    sock().cb.onmessage(audioMsg); // lượt mới, trước cả transcript của bé
    expect(enqueue).toHaveBeenCalledTimes(2);
    sock().cb.onmessage({ serverContent: { inputTranscription: { text: "Vì sao" } } });
  });

  it("transcript trễ của câu cũ không mở lại audio cũ", async () => {
    const { s, sock } = await started("tap");
    const enqueue = vi.spyOn((s as unknown as { playback: { enqueue(x: Float32Array): void } }).playback, "enqueue");
    sock().cb.onmessage(audioMsg);
    s.interrupt();
    sock().cb.onmessage({ serverContent: { inputTranscription: { text: "...", finished: true } } });
    sock().cb.onmessage(audioMsg);
    expect(enqueue).toHaveBeenCalledTimes(1);
  });
});

describe("theo lượt qua phiên thật (start → socket)", () => {
  it("mic chỉ gửi trong lượt của bé; Annie đang nói thì tiếng ồn bị bỏ, không ngắt lời", async () => {
    const { s, sock, mic, ev } = await started();
    const kinds = () => sock().sendRealtimeInput.mock.calls.map((c) => (c[0]?.audio ? "audio" : Object.keys(c[0] ?? {})[0]));
    mic(); // chưa bấm → bỏ
    s.beginChildTurn();
    mic();
    s.endChildTurn();
    sock().cb.onmessage(audioMsg); // Annie nói
    mic(); // tiếng ồn / tiếng vọng → bỏ
    expect(kinds()).toEqual(["activityStart", "audio", "activityEnd"]);
    expect(ev.states.at(-1)).toBe("speaking");
    expect(sock().sendRealtimeInput.mock.calls.some((c) => c[0]?.audioStreamEnd)).toBe(false);
  });
});

describe("nối lại (#15)", () => {
  it("WS đóng giữa lượt → resume bằng handle; sau resume, phát hết hàng đợi → listening", async () => {
    const { s, ev, sock } = await started("voice");
    sock().cb.onmessage({ sessionResumptionUpdate: { resumable: true, newHandle: "h1" } });
    sock().cb.onmessage(audioMsg);
    expect(ev.states.at(-1)).toBe("speaking");
    sock().cb.onclose({ code: 1006 });
    await flush();
    expect(sockets).toHaveLength(2);
    expect(sockets[1]!.config.sessionResumption).toEqual({ handle: "h1" });
    (s as unknown as { signal(x: string): void }).signal("audioDrained");
    expect(ev.states.at(-1)).toBe("listening");
    expect(ev.errors).toHaveLength(0);
  });

  it("goAway khi Annie đang nói → chờ hết lượt rồi mới nối lại (có handle)", async () => {
    const { s, sock } = await started("voice");
    const first = sock();
    first.cb.onmessage({ sessionResumptionUpdate: { resumable: true, newHandle: "h2" } });
    first.cb.onmessage(audioMsg);
    first.cb.onmessage({ goAway: { timeLeft: "5s" } });
    await flush();
    expect(sockets).toHaveLength(1);
    first.cb.onmessage({ serverContent: { generationComplete: true, turnComplete: true } });
    (s as unknown as { signal(x: string): void }).signal("audioDrained");
    await flush();
    expect(first.close).toHaveBeenCalled();
    expect(sockets).toHaveLength(2);
    expect(sockets[1]!.config.sessionResumption).toEqual({ handle: "h2" });
    first.cb.onclose({ code: 1000 }); // socket cũ đóng muộn → bỏ qua
    await flush();
    expect(sockets).toHaveLength(2);
  });

  it("resume thất bại (token hết hạn) → lấy token mới, mở phiên mới không handle", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ...TOKEN, token: "auth_tokens/b" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { ev, sock } = await started("voice");
    sock().cb.onmessage({ sessionResumptionUpdate: { resumable: true, newHandle: "h3" } });
    h.connect.mockImplementationOnce(async () => {
      throw new Error("token expired");
    });
    sock().cb.onclose({ code: 1006 });
    await flush();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const last = sockets.at(-1)!;
    expect(last.config.sessionResumption).toEqual({});
    expect(ev.errors).toHaveLength(0);
    expect(ev.states.at(-1)).toBe("listening");
  });
});

describe("toolCallCancellation (#19)", () => {
  it("huỷ đúng id show_visual đang hiện → visualCancelled", async () => {
    const { s, ev, sock } = await started("voice");
    const shown = vi.fn();
    s.on("showVisual", shown);
    sock().cb.onmessage({
      toolCall: {
        functionCalls: [
          { id: "v1", name: "show_visual", args: { topic: "Mưa", ageBand: "5-6", kind: "cycle", keyIdea: "Nước bay lên" } },
        ],
      },
    });
    expect(shown).toHaveBeenCalledTimes(1);
    sock().cb.onmessage({ toolCallCancellation: { ids: ["other"] } });
    expect(ev.cancelled()).toBe(0);
    sock().cb.onmessage({ toolCallCancellation: { ids: ["v1"] } });
    expect(ev.cancelled()).toBe(1);
    sock().cb.onmessage({ toolCallCancellation: { ids: ["v1"] } });
    expect(ev.cancelled()).toBe(1);
  });
});

describe("start({ mic: false }) — chế độ gõ chữ vẫn dùng giọng Annie", () => {
  it("không xin mic, vẫn kết nối Gemini Live", async () => {
    socketFactory();
    const s = new LiveVoiceSession(TOKEN);
    const ev = track(s);
    await s.start({ mic: false });
    await flush();
    expect(h.requestMic).not.toHaveBeenCalled();
    expect(h.connect).toHaveBeenCalledTimes(1);
    expect(ev.errors).toEqual([]);
  });
});

const visualCall = (id: string) => ({
  toolCall: { functionCalls: [{ id, name: "show_visual", args: { topic: "Mưa", ageBand: "5-6", kind: "cycle", keyIdea: "Mưa rơi từ mây." } }] },
});

async function turns() {
  const x = await started("tap");
  const pb = (x.s as unknown as { playback: { enqueue(a: Float32Array): void; clear(): void } }).playback;
  const enqueue = vi.spyOn(pb, "enqueue");
  const clear = vi.spyOn(pb, "clear");
  let visuals = 0;
  x.s.on("showVisual", () => visuals++);
  return { ...x, enqueue, clear, visuals: () => visuals, say: (m: unknown) => x.sock().cb.onmessage(m) };
}

describe("lượt cũ không chen vào câu trả lời mới", () => {
  it("audio còn xếp hàng + sendText → xoá loa, sang thinking, gửi bằng sendClientContent", async () => {
    const t = await turns();
    t.say(audioMsg);
    expect(t.ev.states.at(-1)).toBe("speaking");
    t.s.sendText("Vì sao trời mưa?");
    expect(t.clear).toHaveBeenCalled();
    expect(t.ev.states.at(-1)).toBe("thinking");
    expect(t.sock().sendClientContent).toHaveBeenCalledWith({ turns: [{ role: "user", parts: [{ text: "Vì sao trời mưa?" }] }], turnComplete: true });
  });

  it("lúc rảnh vẫn đi đường realtimeInput", async () => {
    const t = await turns();
    t.s.sendText("Chào Annie");
    expect(t.sock().sendRealtimeInput).toHaveBeenCalledWith({ text: "Chào Annie" });
    expect(t.sock().sendClientContent).not.toHaveBeenCalled();
  });

  it("audio và hình tới muộn của lượt cũ sau sendText bị bỏ; turnComplete theo sau interrupted không chốt lượt mới", async () => {
    const t = await turns();
    t.say(audioMsg);
    t.s.sendText("Cây lớn thế nào?");
    t.enqueue.mockClear();
    t.say(audioMsg);
    t.say(visualCall("old"));
    expect(t.enqueue).not.toHaveBeenCalled();
    expect(t.visuals()).toBe(0);
    t.say({ serverContent: { interrupted: true } });
    t.say({ serverContent: { turnComplete: true } });
    expect(t.ev.states.at(-1)).toBe("thinking");
    t.say(visualCall("new"));
    t.say(audioMsg);
    expect(t.visuals()).toBe(1);
    expect(t.enqueue).toHaveBeenCalledTimes(1);
  });

  it("bỏ câu đang nói dở (bấm cốc rồi chạm đáp án): câu trả lời cho nó bị bỏ cả khi đã sendText", async () => {
    const t = await turns();
    t.s.beginChildTurn();
    t.s.cancelChildTurn();
    t.s.sendText("[Bé chọn: Đám mây — đúng]");
    t.say(visualCall("cancelled"));
    t.say(audioMsg);
    expect(t.visuals()).toBe(0);
    expect(t.enqueue).not.toHaveBeenCalled();
    t.say({ serverContent: { turnComplete: true } });
    expect(t.ev.states.at(-1)).toBe("thinking");
    t.say(audioMsg);
    expect(t.enqueue).toHaveBeenCalledTimes(1);
  });

  it("lượt bỏ bị câm (server không báo gì): quá hạn thì câu trả lời sau vẫn nghe được", async () => {
    const t = await turns();
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    t.s.beginChildTurn();
    t.s.cancelChildTurn();
    t.s.sendText("Vì sao trời mưa?");
    now.mockReturnValue(1_000_000 + STALE_TURN_MS + 1);
    t.say(audioMsg);
    expect(t.enqueue).toHaveBeenCalledTimes(1);
    now.mockRestore();
  });
});

describe("turnComplete tới muộn", () => {
  it("phát hết tiếng rồi mới chạm món: turnComplete của lượt cũ không chốt lượt mới", async () => {
    const t = await turns();
    t.say(audioMsg);
    t.say({ serverContent: { generationComplete: true } });
    (t.s as unknown as { signal(x: string): void }).signal("audioDrained");
    t.s.sendText("Cây lớn thế nào?");
    t.say({ serverContent: { turnComplete: true } });
    expect(t.ev.states.at(-1)).toBe("thinking");
  });
});

describe("câu chữ chờ kết nối", () => {
  const texts = (s: FakeSocket) => s.sendRealtimeInput.mock.calls.map(([x]) => (x as { text?: string }).text).filter(Boolean);

  it("hai cú chạm lúc đang kết nối → chỉ gửi câu mới nhất", async () => {
    const { release } = socketFactory({ hold: true });
    const s = new LiveVoiceSession(TOKEN);
    const p = s.start({ mic: false });
    s.sendText("Vì sao trời mưa?");
    s.sendText("Cây lớn thế nào?");
    await flush();
    release();
    await p;
    expect(texts(sockets[0]!)).toEqual(["Cây lớn thế nào?"]);
  });

  it("interrupt() lúc đang kết nối → bỏ luôn câu đang chờ", async () => {
    const { release } = socketFactory({ hold: true });
    const s = new LiveVoiceSession(TOKEN);
    const p = s.start({ mic: false });
    s.sendText("Vì sao trời mưa?");
    s.interrupt();
    await flush();
    release();
    await p;
    expect(texts(sockets[0]!)).toEqual([]);
  });
});

describe("bài giới thiệu: kể liền một mạch, xong câu đố mới nghe bé", () => {
  const plan = { topic: "mưa", ageBand: "5-6", kind: "cycle", keyIdea: "Mưa rơi từ mây", steps: ["Nước bốc hơi", "Mây mang mưa"], quiz: { question: "Mưa rơi từ đâu xuống?", kind: "choose", answer: "đám mây", choices: ["đám mây", "biển"] } };
  const tool = (name: string, args: unknown) => ({ toolCall: { functionCalls: [{ id: name, name, args }] } });
  const done = { serverContent: { generationComplete: true, turnComplete: true } };
  const says = (text: string) => ({ serverContent: { outputTranscription: { text } } });
  const texts = (k: FakeSocket) => k.sendRealtimeInput.mock.calls.flatMap(([m]) => ((m as { text?: string }).text ? [(m as { text: string }).text] : []));
  const loud = new Int16Array(320).fill(9000);

  async function telling() {
    const r = await started();
    r.s.setAutoTurn(true);
    r.s.sendText("Vì sao trời mưa?");
    r.sock().cb.onmessage(tool("show_visual", plan));
    r.sock().cb.onmessage(done);
    r.ev.states.length = 0;
    return r;
  }

  it("mỗi lần một bước, đọc xong mới mời bước sau; tiếng ồn không mở lượt; đố xong mới nghe", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { ev, s, mic, sock } = await telling();
      const steps: number[] = [];
      s.on("focusStep", (n) => steps.push(n));
      const segment = (text: string) => {
        sock().cb.onmessage(says(text));
        sock().cb.onmessage(done);
        for (let i = 0; i < 40; i++) mic(loud);
      };
      segment("Để Annie vẽ nhé!");
      expect(texts(sock()).at(-1)).toBe("[Kể bước 1: Nước bốc hơi]");
      segment("Nước bay lên trời.");
      expect(texts(sock()).at(-1)).toBe("[Kể bước 2: Mây mang mưa]");
      expect(steps).toEqual([1]); // hình chỉ chuyển khi Annie bắt đầu nói bước 2
      segment("Rồi mây chở đầy nước.");
      expect(steps).toEqual([1, 2]);
      expect(texts(sock()).at(-1)).toContain("[Kể bước 2"); // nghỉ một nhịp đã
      vi.advanceTimersByTime(BRIDGE_REST_MS);
      expect(texts(sock()).at(-1)).toContain("[Báo đố:");
      segment("Giờ Annie đố bé nhé!");
      expect(texts(sock()).at(-1)).toContain("[Báo đố:");
      expect(ev.states).toEqual([]); // câu đệm chưa phải lượt bé
      vi.advanceTimersByTime(QUIZ_REST_MS);
      expect(texts(sock()).at(-1)).toBe("[Hỏi lại: Mưa rơi từ đâu xuống?]");
      expect(ev.states).toEqual([]);
      segment("Mưa rơi từ đâu xuống nhỉ?");
      expect(ev.states).toEqual(["listening"]);
      const turns = sock().sendRealtimeInput.mock.calls.filter(([m]) => (m as { activityStart?: unknown }).activityStart).length;
      expect(turns).toBeLessThanOrEqual(1); // chỉ sau câu đố
    } finally {
      vi.useRealTimers();
    }
  });

  it("loa còn đọc thì không mời bước sau; đọc xong mà server chưa đóng lượt thì chờ một chút rồi mời", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { s, sock } = await telling();
      const voiced = Buffer.from(new Int16Array(2400).fill(9000).buffer).toString("base64");
      sock().cb.onmessage({ serverContent: { modelTurn: { parts: [{ inlineData: { data: voiced, mimeType: "audio/pcm;rate=24000" } }] } } });
      sock().cb.onmessage({ serverContent: { generationComplete: true } });
      vi.advanceTimersByTime(20_000);
      expect(texts(sock())).toHaveLength(1);
      (s as unknown as { playback: { clear(): void } }).playback.clear(); // hết tiếng
      expect(texts(sock())).toHaveLength(1);
      vi.advanceTimersByTime(TURN_CLOSE_MS);
      expect(texts(sock()).at(-1)).toContain("[Kể bước 1");
      // tin đóng muộn của lượt cũ không được tính là đã kể xong bước 1
      sock().cb.onmessage({ serverContent: { interrupted: true } });
      sock().cb.onmessage({ serverContent: { turnComplete: true } });
      expect(texts(sock())).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("Annie không đáp lời mời → sau vài giây mời bước kế, không đứng im", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { sock } = await telling();
      vi.advanceTimersByTime(STORY_GAP_MS);
      vi.advanceTimersByTime(STORY_GAP_MS);
      expect(texts(sock()).slice(1)).toEqual(["[Kể bước 1: Nước bốc hơi]", "[Kể bước 2: Mây mang mưa]"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("gọi vẽ hai lần cùng một bài → hình không dựng lại", async () => {
    const { s, sock } = await telling();
    const shown = vi.fn();
    s.on("showVisual", shown);
    sock().cb.onmessage(tool("show_visual", plan));
    expect(shown).not.toHaveBeenCalled();
  });

  it("bé chạm để ngắt giữa bài → nghe bé ngay, không nhắc kể nữa", async () => {
    const { s, ev, sock } = await telling();
    s.beginChildTurn();
    expect(ev.states.at(-1)).toBe("listening");
    sock().cb.onmessage(done);
    expect(texts(sock())).toEqual(["Vì sao trời mưa?"]);
  });
});

describe("Gemini đóng lượt mà không nói gì: Annie không được im luôn", () => {
  const empty = { serverContent: { generationComplete: true, turnComplete: true } };
  const heard = (text: string) => ({ serverContent: { inputTranscription: { text } } });
  const texts = (k: FakeSocket) => k.sendRealtimeInput.mock.calls.flatMap(([m]) => ((m as { text?: string }).text ? [(m as { text: string }).text] : []));
  async function asked(said = "Tây lớn lên như thế nào?") {
    const r = await started();
    r.s.beginChildTurn();
    r.s.endChildTurn();
    if (said) r.sock().cb.onmessage(heard(said));
    return r;
  }

  it("bé nói → xin bé nói lại, một lần thôi", async () => {
    const { ev, sock } = await asked();
    sock().cb.onmessage(empty);
    expect(texts(sock())).toEqual([NOT_HEARD_MESSAGE]);
    expect(ev.states.at(-1)).toBe("thinking");
    sock().cb.onmessage(empty);
    expect(texts(sock())).toHaveLength(1);
    expect(ev.states.at(-1)).toBe("listening");
  });

  it("chỉ là tiếng ồn (không ra chữ nào) → không nói gì, nghe tiếp", async () => {
    const { ev, sock } = await asked("");
    sock().cb.onmessage(empty);
    expect(texts(sock())).toEqual([]);
    expect(ev.states.at(-1)).toBe("listening");
  });

  it("câu chạm trên bàn → gửi lại một lần, vẫn trống mới xin nói lại", async () => {
    const { s, sock } = await started();
    s.sendText("Vì sao trời mưa?");
    for (let i = 0; i < 3; i++) sock().cb.onmessage(empty);
    expect(texts(sock())).toEqual(["Vì sao trời mưa?", "Vì sao trời mưa?", NOT_HEARD_MESSAGE]);
  });

  it("Annie có đáp, hoặc đã gọi vẽ → không xin nói lại", async () => {
    const a = await asked();
    a.sock().cb.onmessage({ serverContent: { outputTranscription: { text: "Chào bé!" } } });
    a.sock().cb.onmessage(empty);
    expect(texts(a.sock())).toEqual([]);
    const b = await asked();
    b.sock().cb.onmessage({ toolCall: { functionCalls: [{ id: "x", name: "show_visual", args: { topic: "a", ageBand: "5-6", kind: "cycle", keyIdea: "b" } }] } });
    b.sock().cb.onmessage(empty);
    expect(texts(b.sock())).toEqual([]);
  });

  it("Gemini đoán bé chưa nói hết → đợi; bé nói nốt thì thôi, im thì xin nói lại", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const more = { serverContent: { turnComplete: true, waitingForInput: true } };
      const a = await asked();
      a.sock().cb.onmessage(more);
      expect(texts(a.sock())).toEqual([]);
      a.s.beginChildTurn();
      vi.advanceTimersByTime(NOT_HEARD_WAIT_MS * 2);
      expect(texts(a.sock())).toEqual([]);
      const b = await asked();
      b.sock().cb.onmessage(more);
      vi.advanceTimersByTime(NOT_HEARD_WAIT_MS);
      expect(texts(b.sock())).toEqual([NOT_HEARD_MESSAGE]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("bé về nhà → không xin nói lại nữa", async () => {
    const { s, sock } = await asked();
    s.interrupt();
    sock().cb.onmessage(empty);
    expect(texts(sock())).toEqual([]);
  });
});
