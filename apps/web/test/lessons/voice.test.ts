import { existsSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import clips from "@/lessons/clips.json";
import { COMMON, allSpokenLines, lessonLines, lessonsFor } from "@/lessons";
import { createLessonVoice, lessonVoiceAvailable, sentencesOf } from "@/lessons/voice";
import type { BrowserSpeaker, SpeakHooks } from "@/voice/browserVoice";

class FakeAudio {
  static made: FakeAudio[] = [];
  static reject = false;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  paused = false;
  constructor(public src: string) {
    FakeAudio.made.push(this);
  }
  play() {
    return FakeAudio.reject ? Promise.reject(new Error("NotAllowedError")) : Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

function fakeSpeaker() {
  const calls: { text: string; hooks?: SpeakHooks }[] = [];
  const speaker: BrowserSpeaker = {
    speak: (text, hooks) => void calls.push({ text, hooks }),
    cancel: vi.fn(),
    voiceName: async () => "x",
  };
  return { speaker, calls };
}

const CLIPS = { "Chào bé": "abc.mp3" };

beforeEach(() => {
  vi.useFakeTimers();
  FakeAudio.made = [];
  FakeAudio.reject = false;
  vi.stubGlobal("Audio", FakeAudio);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("tiếng của bài học", () => {
  it("có tiếng thu sẵn → phát file, báo xong một lần", () => {
    const { speaker, calls } = fakeSpeaker();
    const end = vi.fn();
    createLessonVoice({ clips: CLIPS, speaker }).say("Chào bé", end);
    expect(FakeAudio.made[0]!.src).toBe("/lessons/abc.mp3");
    FakeAudio.made[0]!.onended!();
    FakeAudio.made[0]!.onended!();
    vi.advanceTimersByTime(60_000);
    expect(end).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([]);
  });

  it("lời nhiều câu → phát nối từng câu; thiếu một câu thì đọc cả lời bằng giọng trình duyệt", () => {
    const { speaker, calls } = fakeSpeaker();
    const end = vi.fn();
    const v = createLessonVoice({ clips: { "Chào bé!": "a.mp3", "Mình vẽ nhé.": "b.mp3" }, speaker });
    v.say("Chào bé! Mình vẽ nhé.", end);
    expect(FakeAudio.made.map((x) => x.src)).toEqual(["/lessons/a.mp3"]);
    FakeAudio.made[0]!.onended!();
    expect(end).not.toHaveBeenCalled();
    FakeAudio.made[1]!.onended!();
    expect(end).toHaveBeenCalledTimes(1);
    v.say("Chào bé! Câu chưa thu.", end);
    expect(FakeAudio.made).toHaveLength(2);
    expect(calls.map((x) => x.text)).toEqual(["Chào bé! Câu chưa thu."]);
  });

  it("câu sau hỏng khi câu đầu đã phát → coi như xong, không đọc lại từ đầu", () => {
    const { speaker, calls } = fakeSpeaker();
    const end = vi.fn();
    createLessonVoice({ clips: { "A.": "a.mp3", "B.": "b.mp3" }, speaker }).say("A. B.", end);
    FakeAudio.made[0]!.onended!();
    FakeAudio.made[1]!.onerror!();
    expect(end).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([]);
  });

  it("file hỏng → giọng trình duyệt", () => {
    const { speaker, calls } = fakeSpeaker();
    const end = vi.fn();
    createLessonVoice({ clips: CLIPS, speaker }).say("Chào bé", end);
    FakeAudio.made[0]!.onerror!();
    expect(calls.map((c) => c.text)).toEqual(["Chào bé"]);
    calls[0]!.hooks!.onEnd!();
    expect(end).toHaveBeenCalledTimes(1);
  });

  it("bị chặn tự phát → giọng trình duyệt, chỉ đọc một lần", async () => {
    FakeAudio.reject = true;
    const { speaker, calls } = fakeSpeaker();
    createLessonVoice({ clips: CLIPS, speaker }).say("Chào bé", vi.fn());
    await vi.advanceTimersByTimeAsync(0);
    FakeAudio.made[0]!.onerror!();
    expect(calls).toHaveLength(1);
  });

  it("máy không có loa đọc → vẫn báo xong theo độ dài câu", () => {
    const end = vi.fn();
    const text = "Bé làm giống Annie nhé";
    createLessonVoice({ clips: {}, speaker: null }).say(text, end);
    vi.advanceTimersByTime(60 * text.length - 1);
    expect(end).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(end).toHaveBeenCalledTimes(1);
  });

  it("giọng trình duyệt không báo kết thúc → tự chốt để bài không kẹt", () => {
    const { speaker } = fakeSpeaker();
    const end = vi.fn();
    createLessonVoice({ clips: {}, speaker }).say("abcde", end);
    vi.advanceTimersByTime(4000 + 120 * 5);
    expect(end).toHaveBeenCalledTimes(1);
  });

  it("file tải mãi không phát → bỏ file, đọc bằng giọng trình duyệt; file tới muộn không chồng tiếng", () => {
    const { speaker, calls } = fakeSpeaker();
    createLessonVoice({ clips: CLIPS, speaker }).say("Chào bé", vi.fn());
    vi.advanceTimersByTime(4000 + 120 * 7);
    expect(FakeAudio.made[0]!.paused).toBe(true);
    expect(calls.map((c) => c.text)).toEqual(["Chào bé"]);
  });

  it("có tiếng khi có file thu sẵn hoặc giọng Việt", async () => {
    const { speaker } = fakeSpeaker();
    expect(await lessonVoiceAvailable({ voice: "Nina", speaker: null })).toBe(true);
    expect(await lessonVoiceAvailable({ voice: null, speaker })).toBe(true);
    expect(await lessonVoiceAvailable({ voice: null, speaker: { ...speaker, voiceName: async () => null } })).toBe(false);
    expect(await lessonVoiceAvailable({ voice: null, speaker: null })).toBe(false);
  });

  it("stop() → cắt tiếng, không báo xong", () => {
    const { speaker, calls } = fakeSpeaker();
    const end = vi.fn();
    const v = createLessonVoice({ clips: CLIPS, speaker });
    v.say("Chào bé", end);
    v.stop();
    expect(FakeAudio.made[0]!.paused).toBe(true);
    v.say("câu khác", end);
    v.stop();
    calls[0]!.hooks!.onEnd!();
    vi.advanceTimersByTime(60_000);
    expect(end).not.toHaveBeenCalled();
    expect(speaker.cancel).toHaveBeenCalled();
  });

  it("nói câu mới thì câu cũ dừng", () => {
    const { speaker } = fakeSpeaker();
    const first = vi.fn();
    const v = createLessonVoice({ clips: CLIPS, speaker });
    v.say("Chào bé", first);
    v.say("câu khác", vi.fn());
    FakeAudio.made[0]!.onended?.();
    expect(first).not.toHaveBeenCalled();
  });
});

describe("độ phủ tiếng thu sẵn", () => {
  it("allSpokenLines gồm mọi câu của mọi bài và câu chào ghép", () => {
    const lines = allSpokenLines();
    for (const l of lessonsFor(false)) {
      for (const s of lessonLines(l)) expect(lines).toContain(s);
      expect(lines).toContain(`${COMMON.hello} ${l.intro}`);
    }
    expect(new Set(lines).size).toBe(lines.length);
  });
  // Bài gấp sao còn thiếu 14 câu (Gemini TTS từ chối mẻ đó, 2026-12-23): các lời ấy tạm đọc bằng giọng trình duyệt.
  it.skipIf(clips.voice === null)("câu chung và hai bài vẽ đủ tiếng; file nào trong danh sách cũng có thật", () => {
    const map = clips.clips as Record<string, string>;
    const need = [...Object.values(COMMON), ...lessonsFor(false).filter((l) => l.id !== "star").flatMap(lessonLines)].flatMap(sentencesOf);
    expect(need.filter((s) => !map[s])).toEqual([]);
    expect(Object.values(map).filter((f) => !existsSync(path.resolve("public/lessons", f)))).toEqual([]);
  });
});
