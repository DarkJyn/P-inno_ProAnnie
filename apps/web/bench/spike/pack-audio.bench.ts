// @vitest-environment node
/**
 * Tạo tiếng thu sẵn cho các bài. TTS=gemini (mặc định khi chưa có SONIOX_API_KEY, chỉ để demo) hoặc TTS=soniox.
 *   Nghe thử nhiều giọng: cd apps/web && AUDIO=samples BENCH=bench/lesson-audio.bench.ts npx vitest run --config bench/vitest.config.ts
 *   Tạo toàn bộ:          cd apps/web && AUDIO=all     BENCH=bench/lesson-audio.bench.ts npx vitest run --config bench/vitest.config.ts
 * OFFLINE=1: chỉ cắt lại các mẻ đã tải. RETRY=1: xin thêm một lượt cho các câu bị đọc dính nhau.
 * Đọc khoá từ ../../.env.local (GEMINI_API_KEY; hoặc SONIOX_API_KEY + SONIOX_VOICE). Chạy lại thì chỉ tạo câu còn thiếu.
 * Mẫu nằm ở bench/results/voices/, tiếng thật ở public/lessons/ + src/lessons/clips.json. Chỉ gửi lời soạn sẵn, không có dữ liệu của bé.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Mp3Encoder } from "@breezystack/lamejs";
import { test } from "vitest";
import { toWav } from "../../src/server/lessonCommand";
import { align, fragments } from "../splitSpeech";
import { coreLines } from "../../src/packs/core";
import { PACKS, packLines } from "../../src/packs/registry";
import { COMMON, GUIDES } from "../../src/lessons/common";
import { sentencesOf } from "../../src/lessons/voice";

const allSpokenLines = () => [...new Set([...coreLines(), ...PACKS.flatMap(packLines)])];

const env = Object.fromEntries(
  fs
    .readFileSync(path.resolve(__dirname, "../../../../.env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1).trim()]),
);
const TTS = process.env.TTS ?? (env.SONIOX_API_KEY ? "soniox" : "gemini");
/** Gói miễn phí đo 2026-12-23: mỗi model TTS 10 lượt/ngày, 3 lượt/phút → gộp nhiều câu một lượt rồi cắt; hết lượt thì sang model kế (cùng giọng). */
const GEMINI_MODELS = ["gemini-3.8-flash-lite-tts", "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"];
const GEMINI_MODEL = GEMINI_MODELS[0]!; // cũng là khoá tên file
let using = 0;
const PER_BATCH = 14;
const PAD = 24 * 80; // 80 ms mỗi đầu cho khỏi cụt tiếng
const SAMPLE_VOICES = TTS === "gemini" ? ["Leda", "Sulafat", "Achird"] : ["Nina", "Maya", "Emma", "Mina", "Grace"];
const SAMPLE = "Chào bé! Annie là bạn máy biết nói. Mình cùng gấp một ngôi sao giấy nhé!";
const SPEED = 0.95;

const pcmOf = (wav: Buffer) => {
  // 3.8 trả WAV; các model cũ hơn trả PCM thô 24 kHz.
  const at = wav.toString("latin1", 0, 4) === "RIFF" ? wav.indexOf("data") + 8 : 0;
  return new Int16Array(new Uint8Array(wav.subarray(at, at + ((wav.length - at) & ~1))).buffer);
};

/** PCM16 mono → MP3 64 kbps (nhỏ hơn WAV ~6 lần). */
function mp3(pcm: Int16Array, rate = 24000): Buffer {
  const enc = new Mp3Encoder(1, rate, 64);
  const out: Uint8Array[] = [];
  for (let i = 0; i < pcm.length; i += 1152) out.push(new Uint8Array(enc.encodeBuffer(pcm.subarray(i, i + 1152))));
  out.push(new Uint8Array(enc.flush()));
  return Buffer.concat(out);
}

function request(text: string, voice: string): Promise<Response> {
  const signal = AbortSignal.timeout(60_000);
  if (TTS === "gemini") {
    return fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY! },
      body: JSON.stringify({
        model: GEMINI_MODELS[using],
        input: [{ type: "user_input", content: [{ type: "text", text }] }],
        response_format: { type: "audio" },
        generation_config: { speech_config: [{ voice }] },
      }),
      signal,
    });
  }
  return fetch("https://tts-rt.soniox.com/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.SONIOX_API_KEY}` },
    body: JSON.stringify({ model: "tts-rt-v2", language: "vi", voice, audio_format: "mp3", sample_rate: 24000, bitrate: 64000, speed: SPEED, text }),
    signal,
  });
}

async function synth(text: string, voice: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    const r = await request(text, voice);
    if (r.ok) {
      if (TTS !== "gemini") return Buffer.from(await r.arrayBuffer());
      const j = (await r.json()) as { steps?: { content?: { data?: string }[] }[] };
      const data = (j.steps ?? []).flatMap((s) => s.content ?? []).find((x) => x.data)?.data;
      if (data) return Buffer.from(data, "base64");
      if (attempt < 3) continue;
      throw new Error(`Gemini không trả tiếng cho: ${text}`);
    }
    const why = (await r.text()).slice(0, 500);
    if (TTS === "gemini" && /per ?day|not found|invalid/i.test(why) && using + 1 < GEMINI_MODELS.length) {
      log(`${GEMINI_MODELS[using]}: ${r.status} → ${GEMINI_MODELS[using + 1]}`);
      using++;
      continue;
    }
    if (attempt < 5 && (r.status === 429 || r.status >= 500) && !/per ?day/i.test(why)) {
      await new Promise((ok) => setTimeout(ok, r.status === 429 ? 15_000 : 1500 * attempt));
      continue;
    }
    throw new Error(`${TTS} ${r.status}: ${why}`);
  }
}

/** Chép chữ từng mảnh: để ghép mảnh thành câu, và để chắc là đọc đúng chữ. */
async function transcribe(segs: Int16Array[]): Promise<string[]> {
  const ask = `Có ${segs.length} đoạn âm thanh tiếng Việt. Mỗi đoạn đứng ngay sau nhãn "Đoạn số". Chép lại đúng lời của từng đoạn, không gộp, không tách.`;
  const parts = segs.flatMap((s, k) => [{ text: `Đoạn số ${k + 1}:` }, { inlineData: { mimeType: "audio/wav", data: toWav(Buffer.from(s.buffer, s.byteOffset, s.byteLength), 24000).toString("base64") } }]);
  for (let attempt = 0; ; attempt++) {
    const model = attempt % 2 ? "gemini-3.5-flash-lite" : "gemini-3.1-flash-lite";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY! },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: ask }, ...parts] }],
        generationConfig: { responseMimeType: "application/json", responseJsonSchema: { type: "array", items: { type: "object", properties: { so: { type: "integer" }, loi: { type: "string" } }, required: ["so", "loi"] } } },
      }),
      signal: AbortSignal.timeout(60_000),
    }).catch(() => null);
    if (r?.ok) {
      const j = (await r.json()) as { candidates: { content: { parts: { text?: string }[] } }[] };
      const rows = JSON.parse(j.candidates[0]!.content.parts.map((p) => p.text ?? "").join("")) as { so: number; loi: string }[];
      return segs.map((_, k) => rows.find((x) => x.so === k + 1)?.loi ?? "");
    }
    if (attempt === 5) throw new Error(`Không nghe lại được: ${r?.status}`);
    await new Promise((ok) => setTimeout(ok, 5000));
  }
}

/** Gộp câu, tạo một lượt, cắt, nghe lại. WAV gốc giữ ở bench/results/tts (git bỏ qua) để chạy lại không tốn lượt. */
async function geminiBatches(lines: string[], done: (text: string) => boolean, voice: string, save: (text: string, audio: Buffer) => void): Promise<string[]> {
  const dir = path.resolve(__dirname, "../results/tts");
  fs.mkdirSync(dir, { recursive: true });
  const doubts: string[] = [];
  const checks: Promise<void>[] = [];
  let asked = 0;
  for (let i = 0; i < lines.length; i += PER_BATCH) {
    const batch = lines.slice(i, i + PER_BATCH);
    const said = batch.flatMap(sentencesOf);
    if (said.every(done)) continue;
    const text = batch.join("\n<long pause>\n");
    const raw = path.join(dir, `${createHash("sha256").update(`${GEMINI_MODEL}|${voice}|${text}`).digest("hex").slice(0, 16)}.wav`);
    if (!fs.existsSync(raw)) {
      if (process.env.OFFLINE) continue; // chỉ cắt lại các mẻ đã tải
      if (asked++) await new Promise((ok) => setTimeout(ok, 21_000)); // 3 lượt/phút
      try {
        fs.writeFileSync(raw, await synth(text, voice));
      } catch (e) {
        log(`Bỏ mẻ ${i / PER_BATCH + 1}: ${(e as Error).message.slice(0, 300)}`);
        continue;
      }
    }
    const pcm = pcmOf(fs.readFileSync(raw));
    const frags = fragments(pcm, 24000);
    checks.push(
      transcribe(frags.map(([x, y]) => pcm.slice(Math.max(0, x - PAD), y + PAD))).then((heard) => {
        align(heard, said).forEach((hit, k) => {
          if (done(said[k]!)) return;
          if (!hit) return void doubts.push(said[k]!);
          // Nới ra tối đa PAD nhưng không lấn sang mảnh bên cạnh.
          const x = Math.max(hit.from ? frags[hit.from - 1]![1] : 0, frags[hit.from]![0] - PAD);
          const y = Math.min(frags[hit.to]?.[0] ?? pcm.length, frags[hit.to - 1]![1] + PAD);
          save(said[k]!, mp3(pcm.slice(x, y)));
        });
      }),
    );
  }
  for (const r of await Promise.allSettled(checks)) if (r.status === "rejected") log(`Chưa nghe lại được một mẻ: ${r.reason}`);
  return [...new Set(doubts)].filter((s) => !done(s));
}

async function pool<T>(items: T[], size: number, run: (x: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    for (let x = queue.shift(); x !== undefined; x = queue.shift()) await run(x);
  }));
}

/** vitest ẩn console khi test qua, nên ghi thêm ra file. */
const REPORT = path.resolve(__dirname, "pack-audio.txt");
function log(line: string) {
  console.log(line);
  fs.appendFileSync(REPORT, line + "\n");
}

test("tạo tiếng", async () => {
  fs.mkdirSync(path.dirname(REPORT), { recursive: true });
  fs.writeFileSync(REPORT, "");
  const need = TTS === "gemini" ? "GEMINI_API_KEY" : "SONIOX_API_KEY";
  if (!env[need]) throw new Error(`Thiếu ${need} trong .env.local ở thư mục gốc`);
  if (process.env.AUDIO !== "all" && process.env.AUDIO !== "common") {
    const dir = path.resolve(__dirname, "../results/voices");
    fs.mkdirSync(dir, { recursive: true });
    await pool(SAMPLE_VOICES, 3, async (v) => {
      const t = performance.now();
      const audio = await synth(SAMPLE, v);
      const buf = TTS === "gemini" ? mp3(pcmOf(audio)) : audio;
      fs.writeFileSync(path.join(dir, `${v}.mp3`), buf);
      log(`${v}: ${buf.length} byte, ${Math.round(performance.now() - t)} ms`);
    });
    return;
  }
  const voice = TTS === "gemini" ? "Leda" : env.SONIOX_VOICE; // Leda = giọng Annie lúc trò chuyện (LIVE_VOICE_NAME)
  if (!voice) throw new Error("Thiếu SONIOX_VOICE trong .env.local (nghe mẫu rồi chọn)");
  const dir = path.resolve(__dirname, "../../public/lessons");
  fs.mkdirSync(dir, { recursive: true });
  const clips: Record<string, string> = {};
  const fileOf = (text: string) => `${createHash("sha256").update(`${TTS === "gemini" ? GEMINI_MODEL : `tts-rt-v2|${SPEED}`}|${voice}|${text}`).digest("hex").slice(0, 16)}.mp3`;
  const save = (text: string, audio: Buffer) => {
    fs.writeFileSync(path.join(dir, fileOf(text)), audio);
    clips[text] = fileOf(text);
  };
  const missing = [...new Set(allSpokenLines().flatMap(sentencesOf))].filter((text) => {
    if (!fs.existsSync(path.join(dir, fileOf(text)))) return true;
    clips[text] = fileOf(text);
    return false;
  });
  /** AUDIO=common: chỉ xin các câu dùng chung còn thiếu, cho đỡ tốn lượt miễn phí. */
  const shared = [...Object.values(COMMON), ...Object.values(GUIDES)].flatMap(sentencesOf).filter((x) => missing.includes(x));
  let failed: unknown = null;
  try {
    if (TTS === "gemini") {
      const has = (x: string) => x in clips;
      let doubts = await geminiBatches(process.env.AUDIO === "common" ? shared : allSpokenLines(), has, voice, save);
      // Câu bị đọc dính nhau: xin thêm một lượt, chỉ gồm các câu đó.
      if (doubts.length && process.env.RETRY) {
        delete process.env.OFFLINE;
        doubts = await geminiBatches(doubts, has, voice, save);
      }
      if (doubts.length) log(`CÒN THIẾU ${doubts.length} câu (không tách riêng được):\n${doubts.join("\n")}`);
    } else await pool(missing, 4, async (text) => save(text, await synth(text, voice)));
  } catch (e) {
    failed = e; // vẫn ghi những câu đã xong
  }
  const sorted = Object.fromEntries(Object.entries(clips).sort(([a], [b]) => a.localeCompare(b, "vi")));
  fs.writeFileSync(path.resolve(__dirname, "../../src/turn/clips.json"), JSON.stringify({ voice: `${TTS}:${voice}`, clips: sorted }, null, 2) + "\n");
  log(`${Object.keys(clips).length} câu, giọng ${voice}`);
  if (failed) throw failed;
});
