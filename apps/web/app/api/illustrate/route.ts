/**
 * POST /api/illustrate  body { plan: VisualPlan } → text/event-stream (IllustrateEvent, spec §5.2).
 * Có GEMINI_API_KEY → Illustrator (Gemini Flash) stream OpenUI Lang; không key hoặc `?mock=1` → stream mẫu.
 * Bé/Live huỷ (req.signal) → dừng gọi model. Không log nội dung plan.
 * Chống lạm dụng (route gọi Gemini bằng key của server): Origin khác origin → 403;
 * > 20 req/phút/IP → 429; body > 4 KB → 413; trường plan vượt trần độ dài → 400.
 */
import { z } from "zod";
import { quizSchema, visualPlanSchema } from "@proannie/contracts";
import { createIllustrator, toSSE, type Illustrator } from "@proannie/illustrator";
// = edukitPrompt() / edukitJSONSchema() / edukitFixtures, sinh sẵn vì route chạy ở lớp react-server
// (không import được component React của EduKit). Test illustrator-assets giữ cho khớp.
import { ILLUSTRATOR_FIXTURES, ILLUSTRATOR_SCHEMA, ILLUSTRATOR_SYSTEM_PROMPT } from "@/stage/illustratorAssets.generated";
import { forbiddenOrigin, isAllowedOrigin, readJsonCapped } from "@/server/guard";
import { clientIp, createRateLimiter, tooManyRequests } from "@/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4096;
const MAX_DATA_JSON_CHARS = 500;

/**
 * Contract schema (packages/contracts is frozen, so it's wrapped here) + length caps, so the
 * route can't be used as a big-prompt Gemini proxy. Caps are generous for real kid-sized plans.
 */
const cappedPlanSchema = visualPlanSchema.extend({
  topic: z.string().min(1).max(120),
  keyIdea: z.string().min(1).max(200),
  steps: z.array(z.string().min(1).max(80)).min(1).max(5).optional(),
  data: z
    .record(z.string(), z.unknown())
    .refine((d) => JSON.stringify(d).length <= MAX_DATA_JSON_CHARS, {
      message: `JSON.stringify(data) must be ≤ ${MAX_DATA_JSON_CHARS} chars`,
    })
    .optional(),
  quiz: quizSchema.extend({ question: z.string().min(1).max(120), answer: z.string().min(1).max(40) }).optional(),
});

/** 20 req/phút/IP (burst 20). In-memory — xem ghi chú serverless trong src/server/rateLimit.ts. */
const limiter = createRateLimiter({ capacity: 20, perMinute: 20 });

let real: Illustrator | null = null;
let mock: Illustrator | null = null;

function illustrator(forceMock: boolean): Illustrator {
  const base = { systemPrompt: ILLUSTRATOR_SYSTEM_PROMPT, schema: ILLUSTRATOR_SCHEMA, fixtures: ILLUSTRATOR_FIXTURES };
  if (forceMock) return (mock ??= createIllustrator(base));
  return (real ??= createIllustrator({
    ...base,
    apiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
    model: process.env.GEMINI_ILLUSTRATOR_MODEL?.trim() || undefined,
  }));
}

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
  const iter = illustrator(forceMock).stream(parsed.data, { signal: req.signal });
  return new Response(toSSE(iter), {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
