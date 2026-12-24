// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseSSEChunk } from "@/stage/sse";

describe("parseSSEChunk", () => {
  it("giữ phần dư chưa trọn", () => {
    const r = parseSSEChunk('data: {"delta":"a"}\n\ndata: {"del');
    expect(r.events).toEqual([{ delta: "a" }]);
    expect(r.rest).toBe('data: {"del');
  });
});
