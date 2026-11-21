import { expect, test } from "vitest";
import { buildUserMessage } from "../src/index";
import { plan } from "./stub";

test("buildUserMessage includes topic, kind, keyIdea, every step, quiz question", () => {
  const m = buildUserMessage(plan);
  expect(m).toContain(plan.topic);
  expect(m).toContain(plan.kind);
  expect(m).toContain(plan.keyIdea);
  for (const s of plan.steps!) expect(m).toContain(s);
  expect(m).toContain(plan.quiz!.question);
  expect(m).toContain(plan.quiz!.answer);
  expect(m).toContain("root = Scene(");
  expect(m).toMatch(/fence|```/);
});

test("buildUserMessage works without optional fields", () => {
  const m = buildUserMessage({ topic: "Hình tròn", ageBand: "lop1", kind: "shapes", keyIdea: "Tròn" });
  expect(m).toContain("Hình tròn");
  expect(m).toContain("shapes");
  expect(m).not.toContain("undefined");
});
