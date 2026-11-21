/**
 * POST /api/illustrate  body { plan: VisualPlan } → text/event-stream (IllustrateEvent, spec §5.2).
 * Có GEMINI_API_KEY → Illustrator (Gemini Flash) stream OpenUI Lang; không key hoặc `?mock=1` → stream mẫu.
 * Bé/Live huỷ (req.signal) → dừng gọi model. Không log nội dung plan.
 */
import { visualPlanSchema } from "@proannie/contracts";
import { createIllustrator, toSSE, type Illustrator } from "@proannie/illustrator";
// = edukitPrompt() / edukitJSONSchema() / edukitFixtures, sinh sẵn vì route chạy ở lớp react-server
// (không import được component React của EduKit). Test illustrator-assets giữ cho khớp.
import { ILLUSTRATOR_FIXTURES, ILLUSTRATOR_SCHEMA, ILLUSTRATOR_SYSTEM_PROMPT } from "@/stage/illustratorAssets.generated";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = visualPlanSchema.safeParse((body as { plan?: unknown } | null)?.plan);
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
