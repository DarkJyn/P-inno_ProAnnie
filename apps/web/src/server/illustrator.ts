import { createIllustrator, type Illustrator } from "@proannie/illustrator";
// = edukitPrompt() / edukitJSONSchema() / edukitFixtures, sinh sẵn vì route chạy ở lớp react-server
// (không import được component React của EduKit). Test illustrator-assets giữ cho khớp.
import { ILLUSTRATOR_FIXTURES, ILLUSTRATOR_SCHEMA, ILLUSTRATOR_SYSTEM_PROMPT } from "@/stage/illustratorAssets.generated";

let real: Illustrator | null = null;
let mock: Illustrator | null = null;

/** Illustrator dùng chung cho mọi route: `forceMock` → stream fixture; ngược lại dùng GEMINI_API_KEY nếu có. */
export function getIllustrator(forceMock: boolean): Illustrator {
  const base = { systemPrompt: ILLUSTRATOR_SYSTEM_PROMPT, schema: ILLUSTRATOR_SCHEMA, fixtures: ILLUSTRATOR_FIXTURES };
  if (forceMock) return (mock ??= createIllustrator(base));
  return (real ??= createIllustrator({
    ...base,
    apiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
    model: process.env.GEMINI_ILLUSTRATOR_MODEL?.trim() || undefined,
  }));
}
