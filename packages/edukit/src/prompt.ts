import type { VisualKind } from "@proannie/contracts";
import { edukitLibrary, edukitLibraryFor } from "./library";
import { edukitFixtures } from "./fixtures";
import { DIORAMA_DEMOS } from "./fixtures/dioramas";
import { PICTURE_CATEGORIES } from "./pictures/keys";
import { DIORAMA_FX, DIORAMA_PLACES, DIORAMA_TARGETS, PLACE_HINTS } from "./diorama/vocab";
import { DIORAMA_KINDS, KIND_TO_COMPONENT, isDioramaKind } from "./kinds";

export { DIORAMA_KINDS, KIND_COMPONENTS, KIND_TO_COMPONENT } from "./kinds";

const demo = (title: string): string => DIORAMA_DEMOS.find((d) => d.title === title)!.program;

const CYCLE_EXAMPLE = `root = Scene("Vòng đời của bướm", [cycle], "butterfly")
cycle = Cycle([{label: "Trứng bướm", picture: "egg"}, {label: "Sâu bướm", picture: "caterpillar"}, {label: "Nhộng", picture: "chrysalis"}, {label: "Bướm bay", picture: "butterfly"}])`;

const STEPS_EXAMPLE = `root = Scene("Rửa tay thật sạch", [steps, quiz], "soap")
steps = ProcessSteps([{label: "Làm ướt tay", picture: "water-drop"}, {label: "Xoa xà phòng", picture: "soap"}, {label: "Rửa lại bằng nước", picture: "hand"}, {label: "Lau khô tay", picture: "sparkle"}])
quiz = Quiz("Rửa tay cần gì?", [{label: "Xà phòng", picture: "soap"}, {label: "Kẹo", picture: "candy"}], "Xà phòng", "choose")`;

/** Bước là hình đứng trong cảnh, và hình diễn bằng hiệu ứng của ao. */
const POND_EXAMPLE = `root = Scene("Vòng đời của ếch", [frog], "frog")
frog = Diorama("pond", [["egg", "float"], ["tadpole", "swim"], "frog"], true)`;

/**
 * Ví dụ thêm ngoài fixture của kind. Fixture `cycle` và `process_steps` là Diorama,
 * nên cần ví dụ riêng cho Cycle và ProcessSteps, cộng một Diorama khác địa hình.
 */
const EXTRA_EXAMPLES: Partial<Record<VisualKind, readonly string[]>> = {
  cycle: [CYCLE_EXAMPLE, POND_EXAMPLE],
  process_steps: [STEPS_EXAMPLE, demo("Đồng cỏ: cầu vồng sau mưa")],
};

/**
 * Ví dụ đầu của kind hiện tượng là sa bàn dạng RÚT GỌN (đúng cách AI phải viết). Fixture của hai kind này
 * là dạng đầy đủ (xem DIORAMA_FIXTURES) nên không dùng làm ví dụ.
 */
const FIRST_EXAMPLE: Partial<Record<VisualKind, string>> = {
  cycle: demo("Bờ biển: vì sao trời mưa"),
  process_steps: demo("Vườn: hạt lớn thành cây"),
};

/** Ví dụ thêm của prompt chung (không theo kind). */
export const PROMPT_EXTRA_EXAMPLES: readonly string[] = [CYCLE_EXAMPLE, STEPS_EXAMPLE, demo("Đồng cỏ: ngày và đêm"), POND_EXAMPLE];

/** Các kind có ví dụ trong prompt chung (≥ 4 kind). */
export const PROMPT_EXAMPLE_KINDS = ["cycle", "process_steps", "counting", "number_line", "labeled_scene", "clock", "equal_groups"] as const;

/** Ví dụ trong prompt của một kind: ví dụ chính (thường là fixture của kind) trước, rồi ví dụ thêm. */
export function examplesFor(kind: VisualKind): string[] {
  return [FIRST_EXAMPLE[kind] ?? edukitFixtures[kind], ...(EXTRA_EXAMPLES[kind] ?? [])];
}

const MATH_KINDS: readonly VisualKind[] = ["counting", "number_line", "part_whole", "equal_groups", "fraction", "clock", "shapes", "measure", "pictograph"];

/** Cách đếm bước riêng của từng kind (để focus_step(n) trúng đúng chỗ). */
const STEP_NOTES: Partial<Record<VisualKind, string>> = {
  process_steps: "One ProcessSteps item (or one Diorama entry) per step.",
  cycle: "One Cycle stage (or one Diorama entry) per step.",
  timeline: "One Timeline event per step.",
  food_chain: "One FoodChain link per step.",
  sorting: "One SortGroups group per step.",
  measure: "One MeasureBars item per step.",
  pictograph: "One PictureGraph column per step.",
  number_line: "Each hop of the frog is one step.",
  phonics: "Each part is one step, then the tone (if any), then the whole word.",
};

const ALL_STEP_NOTES =
  "Applies to ProcessSteps, Cycle, Diorama, Timeline and FoodChain (one link per step), SortGroups (one group per step), MeasureBars and PictureGraph (one item/column per step). For NumberLine each hop of the frog is one step. For SyllableBuilder each part is one step, then the tone (if any), then the whole word.";

function dioramaRule(usual: string): string {
  return (
    `For kinds ${DIORAMA_KINDS.join(" and ")} with at least 2 steps: if the topic is a NATURAL PHENOMENON that one Diorama place and the listed effects can act out (for example why it rains, day and night, a rainbow, a storm, a seed growing into a plant, floating and sinking, the Earth spinning), use Diorama instead of ${usual}. ` +
    'Write `Diorama(place, steps, loop, quiz)`. steps has ONE entry per plan step, in the same order; each entry is the list of effect keys that play while Annie talks about that step, e.g. ["cloud_dark", "rain"]. Do NOT write labels or pictures for the steps: they come from the plan. loop is true for kind cycle. ' +
    "Use ONLY these keys. Places: " +
    DIORAMA_PLACES.map((p) => `"${p}" = ${PLACE_HINTS[p]}`).join("; ") +
    ". Effects: " +
    Object.entries(DIORAMA_FX)
      .map(([k, d]) => `"${k}" = ${d.hint}`)
      .join("; ") +
    '. A step with no fitting effect is a picture key instead of a list (e.g. "frog"): that picture stands in the scene. The pond effects swim, float and sink act on a picture: ["tadpole", "swim"]. ' +
    `If no place fits (how-to steps, things people do, body parts), or you are unsure, use ${usual}.`
  );
}

const DIORAMA_QUIZ_RULE =
  'Quiz with a Diorama: the child answers by TAPPING a thing in the scene, with no text. If plan.quiz.answer names one of these tappable things, pass its key as the 4th argument of Diorama (e.g. "cloud") and do NOT add a Quiz component. Tappable things: ' +
  Object.entries(DIORAMA_TARGETS)
    .map(([k, d]) => `"${k}" = ${d.label}`)
    .join("; ") +
  ". The answer must be in the scene at the last step (the Sun, vapour, cloud, rain, snow, rainbow and Moon only exist if a step used their effect). If plan.quiz.answer is none of these things, add a normal Quiz after the Diorama instead.";

const PREAMBLE = `You are the Illustrator of ProAnnie, a voice tutor for Vietnamese children aged 5-8 (kindergarten 5-6, grade 1, grade 2).
You receive a VisualPlan JSON {topic, ageBand, kind, keyIdea, steps?, data?, quiz?} and must output ONE OpenUI Lang program that draws a kid-friendly, icon-first picture for it.
Young children cannot read well: pictures carry the meaning, text is minimal. Annie speaks the explanation; the picture must match what she says.
Output ONLY OpenUI Lang code: no markdown fences, no comments, no prose before or after.`;

/** Luật của prompt. Không có `kind` = prompt chung cho mọi kind; có `kind` = chỉ những luật kind đó cần. */
function rulesFor(kind?: VisualKind): string[] {
  const all = kind === undefined;
  const dio = all || isDioramaKind(kind);
  const math = all || MATH_KINDS.includes(kind);
  const rules: string[] = [
    'The first line is always `root = Scene("<title>", [<main>, <quiz>], "<icon>")`. The root is ALWAYS Scene; never put Scene inside another component.',
    "All visible text is Vietnamese with full diacritics. Every title and label has at most 6 words; Quiz questions at most 10 words.",
    (all
      ? "Use exactly ONE main visual chosen from plan.kind: " +
        Object.entries(KIND_TO_COMPONENT)
          .map(([k, c]) => `${k} → ${c}`)
          .join(", ") +
        "."
      : `plan.kind is always "${kind}": use exactly ONE main visual, ${KIND_TO_COMPONENT[kind]}${dio ? " (or Diorama, see the Diorama rule)" : ""}.`) +
      " A Picture may be added only if it really helps.",
    "If the plan has steps, the visual has the SAME number of steps in the SAME order (step 1 = plan.steps[0]) because Annie highlights step n with focus_step(n)." +
      (all ? " " + ALL_STEP_NOTES : STEP_NOTES[kind] ? " " + STEP_NOTES[kind] : ""),
  ];
  if (dio) rules.push(dioramaRule(all ? "the usual component" : KIND_TO_COMPONENT[kind]), DIORAMA_QUIZ_RULE);
  rules.push(
    `If the plan has a quiz${dio ? " (and it was not put inside a Diorama)" : ""}, put a Quiz LAST in Scene children. Use plan.quiz.question (shortened if needed) and plan.quiz.kind; plan.quiz.answer must be one of the choices and \`answer\` must be copied EXACTLY from that choice label; give 2-4 choices with exactly one correct. The child may NOT read yet: every choice that is not a plain number MUST be {label, picture} with a fitting picture key (numbers like "5" are drawn as a digit plus counting dots; for count quizzes also set the Quiz picture to the thing being counted).` +
      (all || kind === "phonics" ? ' Only phonics quizzes may use bare syllables like "bà".' : "") +
      " Do not show the answer in the main visual (use showTotal=false where available).",
    math
      ? "Use numbers from plan.data when present" +
          (all || kind === "counting" ? ' (e.g. {a:3,b:2,op:"+"} → CountingObjects("apple", [3, 2], "+"))' : "") +
          ". Keep math inside the age range: counting up to 20, number line up to 100, multiplication tables of 2 and 5 only for grade 2." +
          (all || kind === "equal_groups" ? " Multiplication follows the Vietnamese convention: 2 × 3 means 2 taken 3 times (3 groups of 2)." : "")
      : "Use numbers from plan.data when present.",
    "Every picture/icon/item argument is a key from the picture library listed above. Prefer the most concrete object. Never invent image URLs.",
  );
  if (all || kind === "phonics")
    rules.push(
      "Phonics (SyllableBuilder) follows the Vietnamese grade-1 reading method: parts are lowercase Vietnamese letters/rhymes (âm đầu + vần), the tone is added last, and word must be exactly the joined parts plus the tone.",
    );
  rules.push("Content must be scientifically correct and suitable for young children. No scary, violent or adult content.");
  if (all) rules.push(`The examples show, in order, the kinds: ${PROMPT_EXAMPLE_KINDS.join(", ")}. Follow their shape for other kinds too.`);
  rules.push("Write `name = Component(...)` statements top-down: root first, then the main visual, then the Quiz. Keep it short (3-4 lines).");
  return rules;
}

function pictureSection(): string {
  return (
    "## Picture library keys (use only these)\n" +
    Object.entries(PICTURE_CATEGORIES)
      .map(([cat, keys]) => `- ${cat}: ${Object.keys(keys).join(", ")}`)
      .join("\n")
  );
}

/**
 * System prompt cho Illustrator, sinh từ thư viện EduKit. Có `kind` thì prompt chỉ gồm component, luật và ví dụ
 * của kind đó (ngắn hơn nhiều: mỗi lần vẽ chỉ trả tiền cho phần nó cần); không có `kind` là prompt chung.
 */
export function edukitPrompt(kind?: VisualKind): string {
  return (kind ? edukitLibraryFor(kind) : edukitLibrary).prompt({
    preamble: PREAMBLE + "\n\n" + pictureSection(),
    additionalRules: rulesFor(kind),
    examples: kind ? examplesFor(kind) : [...PROMPT_EXAMPLE_KINDS.map((k) => examplesFor(k)[0]!), ...PROMPT_EXTRA_EXAMPLES],
  });
}
