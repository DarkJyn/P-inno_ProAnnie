import { createIllustrator, type Illustrator, type IllustratorConfig } from "@proannie/illustrator";
// Luật thuần của EduKit (không React) nên route import thẳng được.
import { DIORAMA_KINDS, checkDiorama, planFallbackProgram } from "@proannie/edukit/rules";
// = edukitPrompt() / edukitJSONSchema() / edukitFixtures, sinh sẵn vì route chạy ở lớp react-server
// (không import được component React của EduKit). Test illustrator-assets giữ cho khớp.
import { ILLUSTRATOR_FIXTURES, ILLUSTRATOR_SCHEMA, ILLUSTRATOR_SYSTEM_PROMPT } from "@/stage/illustratorAssets.generated";
import { ILLUSTRATOR_BY_KIND } from "./illustratorByKind.generated";

let real: Illustrator | null = null;
let mock: Illustrator | null = null;

/**
 * Cấu hình Illustrator của app (chưa có khóa API):
 * - mỗi kind có prompt + schema riêng (ngắn hơn nhiều, và bắt được component dùng nhầm);
 * - Diorama được kiểm với kế hoạch (số bước, đáp án câu đố chạm vào vật);
 * - hình dự phòng của `cycle` / `process_steps` dựng từ chính `plan.steps`.
 */
export function illustratorConfig(): IllustratorConfig {
  return {
    systemPrompt: ILLUSTRATOR_SYSTEM_PROMPT,
    schema: ILLUSTRATOR_SCHEMA,
    fixtures: ILLUSTRATOR_FIXTURES,
    byKind: ILLUSTRATOR_BY_KIND,
    tapQuizKinds: DIORAMA_KINDS,
    planFallback: planFallbackProgram,
    checkDiorama,
  };
}

/**
 * Illustrator dùng chung cho mọi route: `forceMock` → stream fixture; ngược lại dùng GEMINI_API_KEY nếu có.
 * Có ANTHROPIC_API_KEY thì Claude làm model dự phòng: Gemini chưa ra chữ sau ILLUSTRATOR_BACKUP_AFTER_MS
 * (mặc định 2,5 giây) hoặc lỗi thì gọi Claude song song và vẽ bên nào trả lời trước.
 */
export function getIllustrator(forceMock: boolean): Illustrator {
  if (forceMock) return (mock ??= createIllustrator(illustratorConfig()));
  return (real ??= createIllustrator({
    ...illustratorConfig(),
    apiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
    model: process.env.GEMINI_ILLUSTRATOR_MODEL?.trim() || undefined,
    backup: {
      apiKey: process.env.ANTHROPIC_API_KEY?.trim() || undefined,
      model: process.env.ILLUSTRATOR_BACKUP_MODEL?.trim() || undefined,
      afterMs: Number(process.env.ILLUSTRATOR_BACKUP_AFTER_MS) > 0 ? Number(process.env.ILLUSTRATOR_BACKUP_AFTER_MS) : undefined,
    },
  }));
}
