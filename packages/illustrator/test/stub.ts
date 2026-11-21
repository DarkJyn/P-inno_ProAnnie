import { z } from "zod";
import { createLibrary, defineComponent } from "@openuidev/lang-core";
import { VISUAL_KINDS, type VisualKind, type VisualPlan } from "@proannie/contracts";

const Scene = defineComponent({
  name: "Scene",
  description: "Root scene",
  props: z.object({ title: z.string(), children: z.array(z.any()) }),
  component: null,
});
const Dots = defineComponent({
  name: "Dots",
  description: "Counting dots",
  props: z.object({ count: z.number(), label: z.string().optional() }),
  component: null,
});
const Quiz = defineComponent({
  name: "Quiz",
  description: "Quiz",
  props: z.object({
    question: z.string(),
    choices: z.array(z.union([z.string(), z.object({ label: z.string(), picture: z.string().optional() })])),
    answer: z.string(),
    kind: z.string().optional(),
  }),
  component: null,
});

/** Tiny stand-in for edukitJSONSchema() so tests stay React-free. */
export const stubSchema = createLibrary({ root: "Scene", components: [Scene, Dots, Quiz] } as never).toJSONSchema();

export const stubFixtures = Object.fromEntries(
  VISUAL_KINDS.map((k) => [
    k,
    `root = Scene("Hình ${k}", [d, q])\nd = Dots(3, "quả táo")\nq = Quiz("Có mấy quả?", ["2", "3"], "3")`,
  ]),
) as Record<VisualKind, string>;

export const plan: VisualPlan = {
  topic: "Bé đếm táo",
  ageBand: "5-6",
  kind: "counting",
  keyIdea: "Có 3 quả táo",
  steps: ["Nhìn quả táo", "Đếm từng quả"],
  data: { n: 3 },
  quiz: { question: "Có mấy quả táo?", kind: "count", answer: "3" },
};

export async function collect(it: AsyncIterable<string>): Promise<string[]> {
  const out: string[] = [];
  for await (const c of it) out.push(c);
  return out;
}

export async function* fromArray(chunks: string[]): AsyncIterable<string> {
  for (const c of chunks) yield c;
}
