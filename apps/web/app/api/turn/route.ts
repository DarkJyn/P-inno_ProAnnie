/**
 * POST /api/turn { text | pcm (base64 PCM16 16 kHz ≤ 8 giây), scene?, last?, packs? } → TurnReply.
 * Chỉ chạy khi dev hoặc bản build có NEXT_PUBLIC_TURN=1. Không lưu, không log lời bé. Cùng lớp bảo vệ như các route khác.
 */
import { z } from "zod";
import { forbiddenOrigin, isAllowedOrigin, readJsonCapped } from "@/server/guard";
import { clientIp, createRateLimiter, tooManyRequests } from "@/server/rateLimit";
import { jevAsk } from "@/server/jev";
import { handleTurn } from "@/server/turn";
import { geminiAsk } from "@/server/turnAsk";
import { TURN_MAX_SAMPLES } from "@/turn/protocol";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_B64 = Math.ceil((TURN_MAX_SAMPLES * 2) / 3) * 4;
const limiter = createRateLimiter({ capacity: 12, perMinute: 12 });
const short = z.string().min(1).max(120);
const schema = z
  .object({
    text: z.string().trim().min(1).max(200).optional(),
    pcm: z.string().max(MAX_B64).regex(/^[A-Za-z0-9+/]+={0,2}$/).optional(),
    scene: z.object({ topic: short, steps: z.array(short).max(5), at: z.number().int().min(0).max(5), quiz: z.object({ question: short, choices: z.array(short).max(3) }).optional() }).optional(),
    last: z.object({ question: z.string().min(1).max(300), answer: z.string().min(1).max(300) }).optional(),
    packs: z.array(z.string().max(24)).max(12).optional(),
    noVoice: z.boolean().optional(),
  })
  .refine((b) => !!b.text !== !!b.pcm);

export async function POST(req: Request): Promise<Response> {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_TURN !== "1") return new Response(null, { status: 404 });
  if (!isAllowedOrigin(req)) return forbiddenOrigin();
  const rl = limiter.take(clientIp(req));
  if (!rl.ok) return tooManyRequests(rl.retryAfterSec);
  const body = await readJsonCapped(req, MAX_B64 + 3000);
  if (!body.ok) return Response.json({ error: body.error }, { status: body.status });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return Response.json({ error: "invalid_request" }, { status: 400 });
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return Response.json({ error: "no_key" }, { status: 503 });
  const { pcm, ...rest } = parsed.data;
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(20_000)]);
  // Màn đồng ý chỉ nói tới Google, nên bản công khai không gửi lời bé cho Jev dù có khóa.
  const jevKey = process.env.NODE_ENV === "production" ? undefined : process.env.TYPESAFE_API_KEY?.trim();
  // Jev chậm quá 2 giây thì Gemini xét thay; mỗi lượt một đồng hồ riêng vì câu viết lại phải xét lại.
  const jev = jevKey ? (state: object, questions: Record<string, object>) => jevAsk(jevKey, { signal: AbortSignal.any([req.signal, AbortSignal.timeout(2000)]) })(state, questions) : undefined;
  const reply = await handleTurn({ ...rest, pcm: pcm ? Buffer.from(pcm, "base64") : undefined }, { ask: geminiAsk(apiKey, signal), jev });
  return Response.json(reply, { headers: { "Cache-Control": "no-store" } });
}
