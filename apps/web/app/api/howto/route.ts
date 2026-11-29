/**
 * POST /api/howto  body { question } → JSON HowtoResponse (xem src/howto/schema.ts).
 * `?mock=1` hoặc thiếu key → bài mẫu. Chống lạm dụng như /api/studio: Origin khác → 403; > 6 lượt/phút/IP → 429;
 * body > 1 KB → 413; câu hỏi > 200 ký tự → 400. Không log nội dung câu hỏi.
 */
import { z } from "zod";
import { MAX_HOWTO_QUESTION } from "@/howto/schema";
import { forbiddenOrigin, isAllowedOrigin, readJsonCapped } from "@/server/guard";
import { buildHowto } from "@/server/howto";
import { clientIp, createRateLimiter, tooManyRequests } from "@/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 1024;
const limiter = createRateLimiter({ capacity: 6, perMinute: 6 });

const requestSchema = z.object({ question: z.string().trim().min(1).max(MAX_HOWTO_QUESTION) });

export async function POST(req: Request): Promise<Response> {
  if (!isAllowedOrigin(req)) return forbiddenOrigin();
  const rl = limiter.take(clientIp(req));
  if (!rl.ok) return tooManyRequests(rl.retryAfterSec);

  const body = await readJsonCapped(req, MAX_BODY_BYTES);
  if (!body.ok) return Response.json({ error: body.error }, { status: body.status });
  const parsed = requestSchema.safeParse(body.value);
  if (!parsed.success) return Response.json({ error: "invalid_request" }, { status: 400 });

  const forceMock = new URL(req.url).searchParams.get("mock") === "1";
  try {
    const res = await buildHowto(parsed.data.question, { signal: req.signal, forceMock });
    return Response.json(res, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "aborted" }, { status: 499 });
  }
}
