import { z } from "zod";
import { quizSchema, visualPlanSchema } from "@proannie/contracts";

const MAX_DATA_JSON_CHARS = 500;

/**
 * Contract schema (packages/contracts is frozen, so it's wrapped here) + length caps, so the
 * routes can't be used as a big-prompt Gemini proxy. Caps are generous for real kid-sized plans.
 */
export const cappedPlanSchema = visualPlanSchema.extend({
  topic: z.string().min(1).max(120),
  keyIdea: z.string().min(1).max(200),
  steps: z.array(z.string().min(1).max(80)).min(1).max(5).optional(),
  data: z
    .record(z.string(), z.unknown())
    .refine((d) => JSON.stringify(d).length <= MAX_DATA_JSON_CHARS, {
      message: `JSON.stringify(data) must be ≤ ${MAX_DATA_JSON_CHARS} chars`,
    })
    .optional(),
  quiz: quizSchema
    .extend({
      question: z.string().min(1).max(120),
      answer: z.string().min(1).max(40),
      choices: z.array(z.string().min(1).max(40)).max(3).optional(),
    })
    .optional(),
  things: z.array(z.string().min(1).max(40)).max(5).optional(),
});
