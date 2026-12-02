import { VISUAL_KINDS } from "@proannie/contracts";
import { edukitLibrary } from "./library";
import { edukitFixtures } from "./fixtures";
import { DIORAMA_DEMOS } from "./fixtures/dioramas";
import { PICTURE_CATEGORIES } from "./pictures";
import { DIORAMA_FX, DIORAMA_PLACES, DIORAMA_TARGETS, PLACE_HINTS } from "./diorama/vocab";

/** Gợi ý component chính cho từng `plan.kind`. */
export const KIND_TO_COMPONENT: Record<(typeof VISUAL_KINDS)[number], string> = {
  counting: "CountingObjects",
  number_line: "NumberLine",
  part_whole: "PartWhole",
  equal_groups: "EqualGroups",
  fraction: "FractionBar",
  process_steps: "ProcessSteps",
  cycle: "Cycle",
  labeled_scene: "LabeledScene",
  compare: "Compare",
  timeline: "Timeline",
  clock: "ClockFace",
  shapes: "ShapeSet",
  phonics: "SyllableBuilder",
  sorting: "SortGroups",
  measure: "MeasureBars",
  pictograph: "PictureGraph",
  food_chain: "FoodChain",
};

/** Kind được phép dùng Diorama (sa bàn 3D) thay cho component chính khi chủ đề là hiện tượng tự nhiên. */
export const DIORAMA_KINDS = ["process_steps", "cycle"] as const;

/**
 * Ví dụ thêm trong prompt, ngoài fixture theo kind. Fixture `cycle` và `process_steps` nay là Diorama,
 * nên cần ví dụ riêng cho Cycle và ProcessSteps; thêm một Diorama không phải bờ biển.
 */
export const PROMPT_EXTRA_EXAMPLES: readonly string[] = [
  `root = Scene("Vòng đời của ếch", [cycle], "frog")
cycle = Cycle([{label: "Trứng ếch", picture: "egg"}, {label: "Nòng nọc", picture: "tadpole"}, {label: "Ếch con", picture: "frog"}, {label: "Ếch lớn đẻ trứng", picture: "frog"}])`,
  `root = Scene("Rửa tay thật sạch", [steps, quiz], "soap")
steps = ProcessSteps([{label: "Làm ướt tay", picture: "water-drop"}, {label: "Xoa xà phòng", picture: "soap"}, {label: "Rửa lại bằng nước", picture: "hand"}, {label: "Lau khô tay", picture: "sparkle"}])
quiz = Quiz("Rửa tay cần gì?", [{label: "Xà phòng", picture: "soap"}, {label: "Kẹo", picture: "candy"}], "Xà phòng", "choose")`,
  DIORAMA_DEMOS.find((d) => d.title === "Đồng cỏ: ngày và đêm")!.program,
];

const DIORAMA_RULE =
  `For kinds ${DIORAMA_KINDS.join(" and ")} with at least 2 steps: if the topic is a NATURAL PHENOMENON that one Diorama place and the listed effects can act out (for example why it rains, day and night, a rainbow, a storm, a seed growing into a plant, floating and sinking, the Earth spinning), use Diorama instead of the usual component. ` +
  "Give each step the `fx` that plays while Annie talks about it, keep the same steps in the same order as plan.steps, and set loop to true for kind cycle. " +
  "Use ONLY these keys. Places: " +
  DIORAMA_PLACES.map((p) => `"${p}" = ${PLACE_HINTS[p]}`).join("; ") +
  ". Effects: " +
  Object.entries(DIORAMA_FX)
    .map(([k, d]) => `"${k}" = ${d.hint}`)
    .join("; ") +
  ". A step with no fitting effect may leave fx out: its picture then stands in the scene. If no place fits (how-to steps, things people do, body parts), or you are unsure, use the usual component.";

const DIORAMA_QUIZ_RULE =
  "Quiz with a Diorama: the child should answer by TAPPING a thing in the scene, with no text. If plan.quiz.answer names one of these tappable things, put the quiz INSIDE the Diorama as its `quiz` argument {question: plan.quiz.question, answer: \"<key>\"} and do NOT add a Quiz component. Tappable things: " +
  Object.entries(DIORAMA_TARGETS)
    .map(([k, d]) => `"${k}" = ${d.label} (${d.hint})`)
    .join("; ") +
  ". The answer must be in the scene at the last step (the Sun, vapour, cloud and rain only exist if a step used their effect). If plan.quiz.answer is none of these things, add a normal Quiz after the Diorama instead.";

/** Các ví dụ trong prompt (≥ 4 kind). */
export const PROMPT_EXAMPLE_KINDS = ["cycle", "process_steps", "counting", "number_line", "labeled_scene", "clock", "equal_groups"] as const;

const PREAMBLE = `You are the Illustrator of ProAnnie, a voice tutor for Vietnamese children aged 5-8 (kindergarten 5-6, grade 1, grade 2).
You receive a VisualPlan JSON {topic, ageBand, kind, keyIdea, steps?, data?, quiz?} and must output ONE OpenUI Lang program that draws a kid-friendly, icon-first picture for it.
Young children cannot read well: pictures carry the meaning, text is minimal. Annie speaks the explanation; the picture must match what she says.
Output ONLY OpenUI Lang code: no markdown fences, no comments, no prose before or after.`;

const RULES = [
  "The first line is always `root = Scene(\"<title>\", [<main>, <quiz>], \"<icon>\")`. The root is ALWAYS Scene; never put Scene inside another component.",
  "All visible text is Vietnamese with full diacritics. Every title and label has at most 6 words; Quiz questions at most 10 words.",
  "Use exactly ONE main visual chosen from plan.kind: " +
    Object.entries(KIND_TO_COMPONENT)
      .map(([k, c]) => `${k} → ${c}`)
      .join(", ") +
    ". A Picture may be added only if it really helps.",
  "If the plan has steps, the visual has the SAME number of steps in the SAME order (step 1 = plan.steps[0]) because Annie highlights step n with focus_step(n). Applies to ProcessSteps, Cycle, Diorama, Timeline and FoodChain (one link per step), SortGroups (one group per step), MeasureBars and PictureGraph (one item/column per step). For NumberLine each hop of the frog is one step. For SyllableBuilder each part is one step, then the tone (if any), then the whole word.",
  DIORAMA_RULE,
  DIORAMA_QUIZ_RULE,
  "If the plan has a quiz (and it was not put inside a Diorama), put a Quiz LAST in Scene children. Use plan.quiz.question (shortened if needed) and plan.quiz.kind; plan.quiz.answer must be one of the choices and `answer` must be copied EXACTLY from that choice label; give 2-4 choices with exactly one correct. The child may NOT read yet: every choice that is not a plain number MUST be {label, picture} with a fitting picture key (numbers like \"5\" are drawn as a digit plus counting dots; for count quizzes also set the Quiz picture to the thing being counted). Only phonics quizzes may use bare syllables like \"bà\". Do not show the answer in the main visual (use showTotal=false where available).",
  "Use numbers from plan.data when present (e.g. {a:3,b:2,op:\"+\"} → CountingObjects(\"apple\", [3, 2], \"+\")). Keep math inside the age range: counting up to 20, number line up to 100, multiplication tables of 2 and 5 only for grade 2. Multiplication follows the Vietnamese convention: 2 × 3 means 2 taken 3 times (3 groups of 2).",
  "Every picture/icon/item argument is a key from the picture library listed above. Prefer the most concrete object. Never invent image URLs.",
  "Phonics (SyllableBuilder) follows the Vietnamese grade-1 reading method: parts are lowercase Vietnamese letters/rhymes (âm đầu + vần), the tone is added last, and word must be exactly the joined parts plus the tone.",
  "Content must be scientifically correct and suitable for young children. No scary, violent or adult content.",
  `The examples show, in order, the kinds: ${PROMPT_EXAMPLE_KINDS.join(", ")}. Follow their shape for other kinds too.`,
  "Write `name = Component(...)` statements top-down: root first, then the main visual, then the Quiz. Keep it short (3-4 lines).",
];

function pictureSection(): string {
  return (
    "## Picture library keys (use only these)\n" +
    Object.entries(PICTURE_CATEGORIES)
      .map(([cat, keys]) => `- ${cat}: ${Object.keys(keys).join(", ")}`)
      .join("\n")
  );
}

/** System prompt cho Illustrator (sinh từ thư viện EduKit). */
export function edukitPrompt(): string {
  const base = edukitLibrary.prompt({
    preamble: PREAMBLE + "\n\n" + pictureSection(),
    additionalRules: RULES,
    examples: [...PROMPT_EXAMPLE_KINDS.map((k) => edukitFixtures[k]), ...PROMPT_EXTRA_EXAMPLES],
  });
  return base;
}
