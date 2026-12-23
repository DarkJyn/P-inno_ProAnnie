import { z } from "zod";
import { AGE_BANDS } from "./ageBand";

/** Động tác Annie 3D làm mẫu được. */
export const ANNIE_ACTIONS = ["balance", "kick", "helmet", "brake", "cheer", "wait", "sleep"] as const;
export type AnnieAction = (typeof ANNIE_ACTIONS)[number];

const guideRef = { guideId: z.string().min(1), step: z.number().int().min(0) };

const words = (max: number) =>
  z
    .string()
    .min(1)
    .refine((s) => s.trim().split(/\s+/).length <= max, { message: `tối đa ${max} từ` });

export const lessonStepSchema = z.object({
  id: z.string().min(1),
  /** Câu chính Annie nói khi làm mẫu. */
  say: words(15),
  /** Hai cách giúp khác nhau khi bé kẹt. */
  hints: z.tuple([words(15), words(15)]),
  /** Khen nỗ lực, không khẳng định kết quả (Annie không nhìn thấy bé). */
  praise: words(15),
  /** quick = cử động, slow = làm bằng tay: Annie chờ lâu hơn. */
  pace: z.enum(["quick", "slow"]),
  adult: z.boolean().optional(),
  /** Khoá tranh EduKit, dùng khi không có 3D hoặc không có hình hướng dẫn. */
  picture: z.string().min(1),
  show: z.discriminatedUnion("type", [
    z.object({ type: z.literal("annie"), action: z.enum(ANNIE_ACTIONS) }),
    z.object({ type: z.literal("guide"), ...guideRef }),
  ]),
});
export type LessonStep = z.infer<typeof lessonStepSchema>;

/** Bài Annie làm cùng bé (spec 2026-12-23 §7.1). */
export const lessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  picture: z.string().min(1),
  ageBands: z.array(z.enum(AGE_BANDS)).min(1),
  kind: z.enum(["hands", "body", "prepare"]),
  intro: z.string().min(1),
  /** `guide`: dùng một bước hình hướng dẫn thay tranh khi không có tranh đúng món đồ. */
  materials: z.array(z.object({ say: words(15), picture: z.string().min(1), adult: z.boolean().optional(), guide: z.object(guideRef).optional() })),
  steps: z.array(lessonStepSchema).min(3).max(7),
  ending: z.string().min(1),
  risk: z.enum(["green", "yellow"]),
  origin: z.enum(["handmade", "generated"]),
  review: z.discriminatedUnion("status", [
    z.object({ status: z.literal("draft") }),
    z.object({ status: z.literal("auto"), checks: z.string().min(1) }),
    z.object({ status: z.literal("reviewed"), by: z.string().min(1), date: z.string().min(1) }),
  ]),
  sources: z.array(z.string()),
});
export type Lesson = z.infer<typeof lessonSchema>;
