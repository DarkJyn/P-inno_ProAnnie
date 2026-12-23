// @vitest-environment node
/**
 * Tạo tiếng thu sẵn cho các bài (Soniox tts-rt-v2). Đọc SONIOX_API_KEY, SONIOX_VOICE từ ../../.env.local.
 *   Nghe thử nhiều giọng: cd apps/web && AUDIO=samples BENCH=bench/lesson-audio.bench.ts npx vitest run --config bench/vitest.config.ts
 *   Tạo toàn bộ:          cd apps/web && AUDIO=all     BENCH=bench/lesson-audio.bench.ts npx vitest run --config bench/vitest.config.ts
 * Mẫu nằm ở bench/results/voices/, tiếng thật ở public/lessons/ + src/lessons/clips.json. Chỉ gửi lời soạn sẵn, không có dữ liệu của bé.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { test } from "vitest";
import { allSpokenLines } from "../src/lessons";

const env = Object.fromEntries(
  fs
    .readFileSync(path.resolve(__dirname, "../../../.env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1).trim()]),
);
const SAMPLE_VOICES = ["Nina", "Maya", "Emma", "Mina", "Grace"];
const SAMPLE = "Chào bé! Annie là bạn máy biết nói. Mình cùng gấp một ngôi sao giấy nhé!";
const SPEED = 0.95;

async function synth(text: string, voice: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch("https://tts-rt.soniox.com/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.SONIOX_API_KEY}` },
      body: JSON.stringify({ model: "tts-rt-v2", language: "vi", voice, audio_format: "mp3", sample_rate: 24000, bitrate: 64000, speed: SPEED, text }),
      signal: AbortSignal.timeout(30_000),
    });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    if (attempt < 3 && (r.status === 429 || r.status >= 500)) {
      await new Promise((ok) => setTimeout(ok, 1500 * attempt));
      continue;
    }
    throw new Error(`Soniox ${r.status}: ${(await r.text()).slice(0, 300)}`);
  }
}

async function pool<T>(items: T[], size: number, run: (x: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    for (let x = queue.shift(); x !== undefined; x = queue.shift()) await run(x);
  }));
}

test("tạo tiếng", async () => {
  if (!env.SONIOX_API_KEY) throw new Error("Thiếu SONIOX_API_KEY trong .env.local ở thư mục gốc");
  if (process.env.AUDIO !== "all") {
    const dir = path.resolve(__dirname, "results/voices");
    fs.mkdirSync(dir, { recursive: true });
    await pool(SAMPLE_VOICES, 3, async (v) => {
      const t = performance.now();
      const buf = await synth(SAMPLE, v);
      fs.writeFileSync(path.join(dir, `${v}.mp3`), buf);
      console.log(`${v}: ${buf.length} byte, ${Math.round(performance.now() - t)} ms`);
    });
    return;
  }
  const voice = env.SONIOX_VOICE;
  if (!voice) throw new Error("Thiếu SONIOX_VOICE trong .env.local (nghe mẫu rồi chọn)");
  const dir = path.resolve(__dirname, "../public/lessons");
  fs.mkdirSync(dir, { recursive: true });
  const clips: Record<string, string> = {};
  await pool(allSpokenLines(), 4, async (text) => {
    const file = `${createHash("sha256").update(`tts-rt-v2|${voice}|${SPEED}|${text}`).digest("hex").slice(0, 16)}.mp3`;
    if (!fs.existsSync(path.join(dir, file))) fs.writeFileSync(path.join(dir, file), await synth(text, voice));
    clips[text] = file;
  });
  const sorted = Object.fromEntries(Object.entries(clips).sort(([a], [b]) => a.localeCompare(b, "vi")));
  fs.writeFileSync(path.resolve(__dirname, "../src/lessons/clips.json"), JSON.stringify({ voice, clips: sorted }, null, 2) + "\n");
  console.log(`${Object.keys(clips).length} câu, giọng ${voice}`);
});
