/**
 * POST /api/studio  body { question, ageBand } → text/event-stream (StudioEvent, xem src/studio/events.ts).
 * Một luồng cho cả pipeline: meta → text… → plan → ui… → done. `?mock=1` hoặc thiếu key → kịch bản mẫu.
 * Chống lạm dụng (mỗi lượt gọi Gemini 2 lần bằng key của server): Origin khác origin → 403;
 * > 10 lượt/phút/IP → 429; body > 1 KB → 413; câu hỏi > 200 ký tự → 400. Không log nội dung câu hỏi.
 */
import { z } from "zod";
import { AGE_BANDS } from "@proannie/contracts";
import { MAX_QUESTION_CHARS, type StudioEvent } from "@/studio/events";
import { forbiddenOrigin, isAllowedOrigin, readJsonCapped } from "@/server/guard";
import { clientIp, createRateLimiter, tooManyRequests } from "@/server/rateLimit";
import { streamStudio } from "@/server/studio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 1024;
const limiter = createRateLimiter({ capacity: 10, perMinute: 10 });

const requestSchema = z.object({
  question: z.string().trim().min(1).max(MAX_QUESTION_CHARS),
  ageBand: z.enum(AGE_BANDS),
});

const enc = new TextEncoder();
const line = (ev: StudioEvent) => enc.encode(`data: ${JSON.stringify(ev)}\n\n`);

function toSSE(iter: AsyncIterator<StudioEvent>): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await iter.next();
        if (done) controller.close();
        else controller.enqueue(line(value));
      } catch (e) {
        controller.enqueue(line({ t: "error", message: e instanceof Error ? e.message : String(e) }));
        controller.close();
      }
    },
    async cancel() {
      await iter.return?.();
    },
  });
}

export async function POST(req: Request): Promise<Response> {
  if (!isAllowedOrigin(req)) return forbiddenOrigin();
  const rl = limiter.take(clientIp(req));
  if (!rl.ok) return tooManyRequests(rl.retryAfterSec);

  const body = await readJsonCapped(req, MAX_BODY_BYTES);
  if (!body.ok) return Response.json({ error: body.error }, { status: body.status });
  const parsed = requestSchema.safeParse(body.value);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_request", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
      { status: 400 },
    );
  }
  const forceMock = new URL(req.url).searchParams.get("mock") === "1";
  const iter = streamStudio(parsed.data, { signal: req.signal, forceMock });
  return new Response(toSSE(iter), {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
