import fs from "node:fs";
// Hai giây đầu của các bản thu (24 kHz) → 16 kHz, gửi như tiếng bé.
for (const f of process.argv.slice(2)) {
  const b = fs.readFileSync(`bench/results/tts/${f}`); const s = new Int16Array(b.buffer.slice(b.byteOffset + 44, b.byteOffset + 44 + ((b.length - 44) & ~1)));
  const n = Math.min(16000 * 2.6, Math.floor(s.length / 1.5)) | 0; const o = new Int16Array(n); for (let i = 0; i < n; i++) o[i] = s[Math.floor(i * 1.5)];
  const at = Date.now(); const r = await fetch("http://localhost:3000/api/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pcm: Buffer.from(o.buffer).toString("base64") }) }); const j = await r.json();
  console.log(f, "=>", r.status, "|", j.heard, "|", j.kind, JSON.stringify(j.stats), Date.now() - at, "ms");
}
