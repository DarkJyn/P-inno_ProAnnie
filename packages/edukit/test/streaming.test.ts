import { describe, expect, it } from "vitest";
import { createStreamingParser } from "@openuidev/react-lang";
import { VISUAL_KINDS } from "@proannie/contracts";
import { edukitFixtures } from "../src/fixtures";
import { edukitJSONSchema } from "../src/library";

const schema = edukitJSONSchema();

describe("streaming parser on truncated fixtures", () => {
  for (const kind of VISUAL_KINDS) {
    for (const frac of [0.25, 0.5, 0.75]) {
      it(`${kind} cut at ${frac * 100}% does not throw`, () => {
        const src = edukitFixtures[kind];
        const cut = src.slice(0, Math.floor(src.length * frac));
        const p = createStreamingParser(schema, "Scene");
        let result: ReturnType<typeof p.push> | undefined;
        expect(() => {
          // đẩy từng mẩu 24 ký tự như mock Illustrator
          for (let i = 0; i < cut.length; i += 24) result = p.push(cut.slice(i, i + 24));
        }).not.toThrow();
        if (cut.includes("\n")) {
          expect(result?.root).not.toBeNull();
          expect(result?.root?.typeName).toBe("Scene");
        }
      });
    }

    it(`${kind} streamed in chunks ends with zero errors`, () => {
      const src = edukitFixtures[kind];
      const p = createStreamingParser(schema, "Scene");
      for (let i = 0; i < src.length; i += 17) p.push(src.slice(i, i + 17));
      const r = p.getResult(true);
      expect(r.meta.errors).toEqual([]);
      expect(r.root?.typeName).toBe("Scene");
    });
  }
});
