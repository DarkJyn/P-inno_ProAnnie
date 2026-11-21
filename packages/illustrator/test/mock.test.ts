import { expect, test } from "vitest";
import { mockStream } from "../src/index";
import { collect, plan, stubFixtures } from "./stub";

test("mockStream reassembles to fixture with default chunk size 24", async () => {
  const chunks = await collect(mockStream(plan, stubFixtures, { delayMs: 0 }));
  expect(chunks.join("")).toBe(stubFixtures.counting);
  expect(chunks[0]!.length).toBe(24);
  expect(chunks.length).toBe(Math.ceil(stubFixtures.counting.length / 24));
});

test("mockStream stops when aborted mid-way", async () => {
  const ac = new AbortController();
  const out: string[] = [];
  for await (const c of mockStream(plan, stubFixtures, { chunkSize: 5, delayMs: 5, signal: ac.signal })) {
    out.push(c);
    if (out.length === 2) ac.abort();
  }
  expect(out.length).toBe(2);
  expect(out.join("").length).toBeLessThan(stubFixtures.counting.length);
});

test("mockStream with already-aborted signal yields nothing", async () => {
  const ac = new AbortController();
  ac.abort();
  expect(await collect(mockStream(plan, stubFixtures, { signal: ac.signal }))).toEqual([]);
});

test("abort during delay resolves promptly", async () => {
  const ac = new AbortController();
  const it = mockStream(plan, stubFixtures, { chunkSize: 5, delayMs: 10_000, signal: ac.signal })[Symbol.asyncIterator]();
  await it.next(); // first chunk is emitted without waiting
  const t0 = Date.now();
  const p = it.next();
  setTimeout(() => ac.abort(), 10);
  expect((await p).done).toBe(true);
  expect(Date.now() - t0).toBeLessThan(1000);
});
