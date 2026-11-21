/**
 * POST /api/illustrate  body { plan: VisualPlan } → text/event-stream (IllustrateEvent, spec §5.2).
 * Có GEMINI_API_KEY → Illustrator (Gemini Flash) stream OpenUI Lang; không key hoặc `?mock=1` → stream mẫu.
 * Bé/Live huỷ (req.signal) → dừng gọi model. Không log nội dung plan.
 * Chống lạm dụng (route gọi Gemini bằng key của server): Origin khác origin → 403;
 * > 20 req/phút/IP → 429; body > 4 KB → 413; trường plan vượt trần độ dài → 400.
 */
import { toSSE } from "@proannie/illustrator";
import { forbiddenOrigin, isAllowedOrigin, readJsonCapped } from "@/server/guard";
import { getIllustrator } from "@/server/illustrator";
import { cappedPlanSchema } from "@/server/plan";
import { clientIp, createRateLimiter, tooManyRequests } from "@/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;

/** 20 req/phút/IP (burst 20). In-memory — xem ghi chú serverless trong src/server/rateLimit.ts. */
const limiter = createRateLimiter({ capacity: 20, perMinute: 20 });

export async function POST(req: Request): Promise<Response> {
  if (!isAllowedOrigin(req)) return forbiddenOrigin();
  const rl = limiter.take(clientIp(req));
  if (!rl.ok) return tooManyRequests(rl.retryAfterSec);

  const body = await readJsonCapped(req, MAX_BODY_BYTES);
  if (!body.ok) return Response.json({ error: body.error }, { status: body.status });
  const parsed = cappedPlanSchema.safeParse((body.value as { plan?: unknown } | null)?.plan);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_plan", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
      { status: 400 },
    );
  }
  const forceMock = new URL(req.url).searchParams.get("mock") === "1";
  const iter = getIllustrator(forceMock).stream(parsed.data, { signal: req.signal });
  return new Response(toSSE(iter), {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
