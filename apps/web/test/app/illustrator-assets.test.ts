// @vitest-environment node
/**
 * Route server (/api/studio) chạy ở lớp react-server của Next, không import được component React của EduKit.
 * Nên prompt + JSON schema + fixtures (bản chung và bản theo từng kind) được sinh sẵn vào src/stage/illustratorAssets.generated.ts.
 * Test này giữ file đó khớp với EduKit. Cập nhật:
 *   UPDATE_ILLUSTRATOR_ASSETS=1 npx vitest run test/app/illustrator-assets.test.ts   (trong apps/web)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { VISUAL_KINDS } from "@proannie/contracts";
import { edukitFixtures, edukitJSONSchema, edukitPrompt } from "@proannie/edukit";

const FILE = fileURLToPath(new URL("../../src/stage/illustratorAssets.generated.ts", import.meta.url));

function render(): string {
  return `/* eslint-disable */
// SINH TỰ ĐỘNG từ @proannie/edukit — KHÔNG sửa tay. Xem test/app/illustrator-assets.test.ts để cập nhật.
// (Route handler của Next chạy ở lớp react-server nên không import thẳng component React của EduKit.)
import type { VisualKind } from "@proannie/contracts";

export const ILLUSTRATOR_SYSTEM_PROMPT: string = ${JSON.stringify(edukitPrompt())};

export const ILLUSTRATOR_SCHEMA: object = ${JSON.stringify(edukitJSONSchema())};

export const ILLUSTRATOR_FIXTURES: Record<VisualKind, string> = ${JSON.stringify(edukitFixtures, null, 2)};
`;
}

const FILE_BY_KIND = fileURLToPath(new URL("../../src/server/illustratorByKind.generated.ts", import.meta.url));

/** File riêng, chỉ server import: prompt theo kind khá lớn, không được lọt vào bundle của trình duyệt. */
function renderByKind(): string {
  return `/* eslint-disable */
// SINH TỰ ĐỘNG từ @proannie/edukit — KHÔNG sửa tay. Xem test/app/illustrator-assets.test.ts để cập nhật.
import type { VisualKind } from "@proannie/contracts";

// Prompt + schema riêng của từng kind (chỉ gồm component của kind đó): mỗi lần vẽ chỉ gửi phần nó cần.
export const ILLUSTRATOR_BY_KIND: Record<VisualKind, { systemPrompt: string; schema: object }> = {
${VISUAL_KINDS.map((k) => `  ${JSON.stringify(k)}: { systemPrompt: ${JSON.stringify(edukitPrompt(k))}, schema: ${JSON.stringify(edukitJSONSchema(k))} },`).join("\n")}
};
`;
}

describe("illustratorAssets.generated.ts", () => {
  it("bản theo kind khớp với EduKit", () => {
    const want = renderByKind();
    if (process.env.UPDATE_ILLUSTRATOR_ASSETS) writeFileSync(FILE_BY_KIND, want, "utf8");
    let have = "";
    try {
      have = readFileSync(FILE_BY_KIND, "utf8");
    } catch {
      /* chưa có */
    }
    expect(have === want, "file sinh sẵn đã cũ — chạy lại với UPDATE_ILLUSTRATOR_ASSETS=1").toBe(true);
  });

  it("khớp với EduKit (prompt, schema, fixtures)", () => {
    const want = render();
    if (process.env.UPDATE_ILLUSTRATOR_ASSETS) writeFileSync(FILE, want, "utf8");
    let have = "";
    try {
      have = readFileSync(FILE, "utf8");
    } catch {
      /* chưa có */
    }
    expect(have === want, "file sinh sẵn đã cũ — chạy lại với UPDATE_ILLUSTRATOR_ASSETS=1").toBe(true);
  });
});
