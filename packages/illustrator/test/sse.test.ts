import { expect, test } from "vitest";
import { toSSE } from "../src/index";
import { fromArray } from "./stub";

async function readAll(s: ReadableStream<Uint8Array>): Promise<string> {
  const dec = new TextDecoder();
  let out = "";
  const r = s.getReader();
  for (;;) {
    const { value, done } = await r.read();
    if (done) break;
    out += dec.decode(value, { stream: true });
  }
  return out;
}

test("toSSE emits delta events then done", async () => {
  const text = await readAll(toSSE(fromArray(["root = ", 'Scene("Đếm\n")'])));
  expect(text).toBe(
    `data: ${JSON.stringify({ delta: "root = " })}\n\n` +
      `data: ${JSON.stringify({ delta: 'Scene("Đếm\n")' })}\n\n` +
      `data: {"done":true}\n\n`,
  );
  // newlines inside a delta are JSON-escaped, so each event stays on one line
  expect(text.split("\n\n").filter(Boolean).every((l) => !l.includes("\n"))).toBe(true);
});

test("toSSE emits error event when iterator throws", async () => {
  async function* bad() {
    yield "a";
    throw new Error("boom");
  }
  const text = await readAll(toSSE(bad()));
  expect(text).toBe(`data: {"delta":"a"}\n\ndata: {"error":"boom"}\n\n`);
});

test("cancelling the stream returns the iterator", async () => {
  let finalized = false;
  async function* gen() {
    try {
      for (;;) yield "x";
    } finally {
      finalized = true;
    }
  }
  const r = toSSE(gen()).getReader();
  await r.read();
  await r.cancel();
  expect(finalized).toBe(true);
});
