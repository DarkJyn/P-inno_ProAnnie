/**
 * POST /api/lesson-command  body { pcm: base64 PCM16 mono 16 kHz, ≤ 5 giây } → { command }.
 * [DEMO Gemini] Không có GEMINI_API_KEY → luôn "none". Không lưu, không log âm thanh.
 * Chống lạm dụng như các route khác: khác origin → 403, > 30 lần/phút/IP → 429, quá cỡ → 413.
 */
import { COMMAND_MAX_SAMPLES } from "@/lessons/command";
import { forbiddenOrigin, isAllowedOrigin, readJsonCapped } from "@/server/guard";
import { classifyCommand } from "@/server/lessonCommand";
import { clientIp, createRateLimiter, tooManyRequests } from "@/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PCM_BYTES = COMMAND_MAX_SAMPLES * 2;
const MAX_BODY_BYTES = Math.ceil((MAX_PCM_BYTES * 4) / 3) + 100;
const NO_STORE = { "Cache-Control": "no-store" };
const limiter = createRateLimiter({ capacity: 30, perMinute: 30 });

export async function POST(req: Request): Promise<Response> {
  if (!isAllowedOrigin(req)) return forbiddenOrigin();
  const rl = limiter.take(clientIp(req));
  if (!rl.ok) return tooManyRequests(rl.retryAfterSec);
  const body = await readJsonCapped(req, MAX_BODY_BYTES);
  if (!body.ok) return Response.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  const b64 = (body.value as { pcm?: unknown } | null)?.pcm;
  const pcm = typeof b64 === "string" && /^[A-Za-z0-9+/]+={0,2}$/.test(b64) ? Buffer.from(b64, "base64") : null;
  if (!pcm || pcm.length < 2 || pcm.length % 2 || pcm.length > MAX_PCM_BYTES) {
    return Response.json({ error: "invalid_audio" }, { status: 400, headers: NO_STORE });
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return Response.json({ command: "none" }, { headers: NO_STORE });
  try {
    const signal = AbortSignal.any([req.signal, AbortSignal.timeout(5000)]);
    const command = await classifyCommand(pcm, { apiKey, model: process.env.GEMINI_LISTEN_MODEL?.trim(), signal });
    return Response.json({ command }, { headers: NO_STORE });
  } catch (err) {
    console.error("[lesson-command] failed:", (err as Error)?.name, (err as { status?: number })?.status ?? "");
    return Response.json({ error: "listen_failed" }, { status: 502, headers: NO_STORE });
  }
}
