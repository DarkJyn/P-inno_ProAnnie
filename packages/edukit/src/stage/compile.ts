/**
 * VisualPlan → StageScript. Thuần, đồng bộ, không ném lỗi; không log (kế hoạch chứa lời bé).
 * null = không đủ dữ liệu để vẽ đúng (Annie kể bằng cử chỉ). Luật: docs/research/2026-12-24-stage-script-architecture.md §5, §6.
 */
import type { VisualPlan } from "@proannie/contracts";
import { DIORAMA_FX, resolveFx, type DioramaPlace } from "../diorama/vocab";
import { PICTURE_CATEGORIES } from "../pictures/keys";
import { asInt, numbersIn, pick, str } from "./numbers";
import { buildQuiz, type QuizScene } from "./quiz";
import type { BlocksStage, Beat, CompareBy, Gap, GroupsStage, HeroStage, LineupStage, NatureStage, PropKey, StageScript, TrailStage } from "./types";
import { namesUnknownThing, propOf, propsOf, tokens } from "./vocab";

/** Đếm tối đa. */
const MAX_COUNT = 20;
/** Đường số: tối đa bấy nhiêu viên đá. */
const MAX_STONES = 12;
const MAX_LINE = 100;
const MAX_PIECES = 12;
const MAX_ITEMS = 5;

interface Input {
  plan: VisualPlan;
  data: Record<string, unknown>;
  topic: string;
  keyIdea: string;
  steps: string[];
  /** Theo đúng vị trí trong `plan.things`; null = tên lạ. */
  things: (PropKey | null)[];
  text: string;
  gaps: Gap[];
}

interface Draft {
  body: GroupsStage | TrailStage | NatureStage | LineupStage | HeroStage | BlocksStage;
  beats: Beat[];
  onStage: PropKey[];
  nature?: QuizScene["nature"];
  badMath?: boolean;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const within = (n: number | null | undefined, min: number, max: number): n is number => typeof n === "number" && n >= min && n <= max;
const known = (list: (PropKey | null)[]) => [...new Set(list.filter((k): k is PropKey => k !== null))];

/** Mỗi bước nói một phần tử; bước thừa thì cả nhóm, phần tử thừa dồn vào bước cuối. */
function spread(input: Input, count: number): Beat[] {
  const beats = input.steps.length || Math.max(1, count);
  return range(beats).map((i) => ({
    items: i >= count ? range(count) : i === beats - 1 ? range(count).slice(i) : [i],
  }));
}

/** Vật để đếm. null = nói tới một vật cụ thể mà ta không có hình. */
function countable(input: Input): PropKey | null {
  if (input.things.length) return input.things[0]!;
  const found = propOf(input.topic) ?? propOf(input.text);
  if (found) return found;
  if (namesUnknownThing(input.text)) return null;
  input.gaps.push("item");
  return "apple";
}

/* ------------------------------ đếm, đường số ------------------------------ */

function arithmetic(input: Input): { a: number; b: number | null; minus: boolean; badMath: boolean } | null {
  const { data, plan } = input;
  const fromText = numbersIn(input.topic).length >= 2 ? numbersIn(input.topic) : numbersIn(input.keyIdea);
  const given = pick(data, "a", "start", "from", "left", "whole", "total");
  const a = given ?? fromText[0] ?? numbersIn(input.topic)[0] ?? null;
  let b = pick(data, "b", "jump", "add", "remove", "take", "right") ?? (given === null ? (fromText[1] ?? null) : null);
  if (b === null && given !== null && fromText[0] === given) b = fromText[1] ?? null;
  if (a === null || a < 0) return null;

  const all = ` ${tokens(input.text).join(" ")} `;
  const op = str(data.op).toLowerCase();
  const less = / (trừ|bớt|còn lại|cho đi|ăn mất|bay đi|lùi|ăn) /.test(all);
  const more = / (cộng|thêm|gộp|tất cả) /.test(all);
  let minus: boolean;
  if (op) minus = ["-", "−", "trừ", "minus", "subtract"].includes(op);
  else if (b !== null && b < 0) minus = true;
  else if (pick(data, "jump", "add") !== null) minus = false;
  else if (pick(data, "remove", "take") !== null) minus = true;
  else if (b !== null && less && more) return null;
  else minus = less;
  if (b !== null) b = Math.abs(b);
  // nói thêm / bớt mà không biết mấy: vẽ ra chắc chắn sai
  if (b === null && (less || / (cộng|thêm) /.test(all))) return null;
  const result = b === null ? a : minus ? a - b : a + b;
  if (result < 0) return null;

  // kế hoạch tự mâu thuẫn: ý chính nói kết quả khác, hoặc đáp án khác phép tính đang vẽ
  let badMath = false;
  const said = numbersIn(input.keyIdea);
  if (b !== null && said.length === 3 && said[0] === a && said[1] === b && said[2] !== result) badMath = true;
  const answer = asInt(str(plan.quiz?.answer));
  const asked = ` ${tokens(plan.quiz?.question).join(" ")} `;
  const sameProblem = numbersIn(plan.quiz?.question).every((n) => n === a || n === b);
  if (b !== null && answer !== null && sameProblem) {
    if (/ (tất cả|còn lại|bằng mấy|bằng bao nhiêu|tổng) /.test(asked)) badMath ||= answer !== result;
    else badMath ||= ![a, b, result].includes(answer);
  }
  return { a, b, minus, badMath };
}

function counting(input: Input): Draft | null {
  const sum = arithmetic(input);
  if (!sum) return null;
  const { a, b, minus, badMath } = sum;
  const total = minus || b === null ? a : a + b;
  if (!within(a, 1, MAX_COUNT) || !within(total, 1, MAX_COUNT)) return null;
  const prop = countable(input);
  if (!prop) return null;
  const counts = minus || !b ? [a] : [a, b];
  // "3 quả táo và 2 quả cam": hai nhóm hai vật
  const second = (counts.length === 2 && input.things.length === 2 && input.things[1]) || prop;
  const groups = counts.map((count, i) => ({ prop: i ? second : prop, count }));
  const body: GroupsStage = { stage: "groups", layout: "mats", groups, takeAway: minus ? (b ?? 0) : 0 };
  return { body, beats: spread(input, counts.length), onStage: known([prop, second]), badMath };
}

function numberLine(input: Input): Draft | null {
  const sum = arithmetic(input);
  if (!sum || sum.b === null) return null;
  const { a, b, minus, badMath } = sum;
  const to = minus ? a - b! : a + b!;
  const low = Math.min(a, to);
  const high = Math.max(a, to);
  if (high > MAX_LINE || high - low >= MAX_STONES) return null;
  // bắt đầu từ 0 khi vừa khung (chỉ số viên đá trùng con số), không thì chỉ đoạn quanh phép nhảy
  const first = high < MAX_STONES ? 0 : Math.max(0, low - Math.min(1, MAX_STONES - 1 - (high - low)));
  const last = Math.max(high, Math.min(first + MAX_STONES - 1, high + 1));
  const nodes = range(last - first + 1).map((i) => ({ prop: null, number: first + i }));
  const count = input.steps.length || 3;
  const between = range(high - low + 1).map((i) => low - first + i);
  const beats = range(count).map((i) => ({ items: i === count - 1 ? [to - first] : i === 0 ? [a - first] : between }));
  return { body: { stage: "trail", loop: false, nodes, hop: { from: a, to } }, beats, onStage: [], badMath };
}

/* ------------------------------ nhóm ------------------------------ */

function partWhole(input: Input): Draft | null {
  const { data } = input;
  const said = numbersIn(input.keyIdea);
  const whole = pick(data, "whole", "total", "a") ?? said[0] ?? null;
  const listed = Array.isArray(data.parts) ? data.parts.map(asInt) : null;
  let parts = listed ?? said.slice(1, 3);
  if (parts.length === 1 && whole !== null && parts[0] != null) parts = [parts[0], whole - parts[0]];
  if (!within(whole, 2, MAX_COUNT) || parts.length < 2 || parts.length > MAX_ITEMS) return null;
  if (!parts.every((p): p is number => within(p, 1, MAX_COUNT))) return null;
  if ((parts as number[]).reduce((x, y) => x + y, 0) !== whole) return null;
  const prop = countable(input);
  if (!prop) return null;
  // "4 bạn nữ và 5 bạn nam": mỗi phần là một vật riêng khi kế hoạch nói đủ tên, đúng thứ tự
  const named = [input.things, propsOf(input.keyIdea)].find((list) => list.length === parts.length && list.every((k) => k !== null));
  const props = (parts as number[]).map((_, i) => named?.[i] ?? prop);
  const groups = (parts as number[]).map((count, i) => ({ prop: props[i]!, count }));
  const body: GroupsStage = { stage: "groups", layout: "split", groups, takeAway: 0 };
  return { body, beats: spread(input, parts.length), onStage: known(props) };
}

function equalGroups(input: Input): Draft | null {
  const { data } = input;
  const all = tokens(input.text).join(" ");
  const spoken = all.match(/(\d+) nhóm mỗi nhóm (\d+)/);
  const share = all.match(/chia (?:đều )?(\d+) .*?cho (\d+)/);
  const total = pick(data, "total", "whole") ?? (share ? Number(share[1]) : null);
  let groups = pick(data, "groups", "numGroups") ?? (spoken ? Number(spoken[1]) : share ? Number(share[2]) : null);
  let each = pick(data, "each", "perGroup", "per_group", "size") ?? (spoken ? Number(spoken[2]) : null);
  if (each === null && total !== null && groups) each = total / groups;
  if (groups === null && total !== null && each) groups = total / each;
  if (!within(groups, 2, 10) || !within(each, 1, MAX_COUNT) || !Number.isInteger(groups) || !Number.isInteger(each)) return null;
  if (groups * each > MAX_COUNT || (total !== null && groups * each !== total)) return null;
  const prop = countable(input);
  if (!prop) return null;
  const body: GroupsStage = { stage: "groups", layout: "mats", groups: range(groups).map(() => ({ prop, count: each })), takeAway: 0 };
  return { body, beats: spread(input, groups), onStage: [prop] };
}

function sorting(input: Input): Draft | null {
  const raw = input.data.groups;
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 3) return null;
  const groups = raw.map((group) => {
    const members: unknown = Array.isArray(group) ? group : (group as { items?: unknown } | null)?.items;
    const items = known((Array.isArray(members) ? members : []).map((m) => propOf(str(m)))).slice(0, MAX_ITEMS);
    return { prop: items[0]!, count: items.length, items };
  });
  if (groups.some((g) => !g.items.length)) return null;
  const all = groups.flatMap((g) => g.items);
  // một con nằm ở hai giỏ là dữ liệu sai
  if (new Set(all).size !== all.length) return null;
  return { body: { stage: "groups", layout: "baskets", groups, takeAway: 0 }, beats: spread(input, groups.length), onStage: all };
}

/** Bước "Đếm cam: 3" → vật + số. Trong ngữ cảnh đếm, "cam" là quả cam. */
function countedStep(step: string, thing: PropKey | null | undefined): { prop: PropKey | null; count: number | null } {
  const name = tokens(step)
    .filter((w) => !/^\d+$/.test(w) && w !== "đếm")
    .join(" ");
  const prop = thing ?? (name === "cam" ? "orange" : propOf(name));
  return { prop, count: numbersIn(step)[0] ?? null };
}

function columns(input: Input, max: number): { prop: PropKey; count: number }[] | null {
  const aligned = input.things.length === input.steps.length;
  const cols = input.steps.map((s, i) => countedStep(s, aligned ? input.things[i] : null));
  if (cols.length < 2 || !cols.every((c) => c.prop && within(c.count, 1, max))) return null;
  return cols as { prop: PropKey; count: number }[];
}

function pictograph(input: Input): Draft | null {
  const cols = columns(input, MAX_COUNT);
  if (!cols) return null;
  return { body: { stage: "groups", layout: "stacks", groups: cols, takeAway: 0 }, beats: spread(input, cols.length), onStage: cols.map((c) => c.prop) };
}

/* ------------------------------ so sánh, đo ------------------------------ */

function compare(input: Input): Draft | null {
  const topic = numbersIn(input.topic);
  const left = pick(input.data, "left", "a") ?? topic[0] ?? null;
  const right = pick(input.data, "right", "b") ?? topic[1] ?? null;
  if (left !== null && right !== null) {
    if (!within(left, 1, MAX_COUNT) || !within(right, 1, MAX_COUNT)) return null;
    const first = countable(input);
    if (!first) return null;
    const second = input.things[1] ?? first;
    const groups = [{ prop: first, count: left }, { prop: second, count: right }];
    return { body: { stage: "groups", layout: "stacks", groups, takeAway: 0 }, beats: spread(input, 2), onStage: known([first, second]) };
  }
  let props = known(input.things);
  if (props.length < 2) props = propsOf(input.topic);
  if (props.length < 2) props = propsOf(`${input.topic} . ${input.keyIdea}`);
  if (props.length < 2) return null;
  const plain = props.slice(0, 2).map((prop) => ({ prop, units: 0 }));
  const measured = input.things.length === 2 && known(input.things).length === 2 ? amountsIn(input.data) : null;
  const items = measured ? plain.map((it, i) => ({ ...it, amount: measured.amounts[i]! })) : plain;
  return { body: { stage: "lineup", ...(measured && { by: measured.by }), items }, beats: spread(input, items.length), onStage: items.map((i) => i.prop) };
}

const COMPARE_BY: readonly CompareBy[] = ["weight", "speed", "height", "length"];
/** Hai số đo khác nhau, cùng thứ tự với hai vật. Thiếu hay lạ thì null: thà không diễn hơn kém còn hơn diễn sai. */
function amountsIn(data: Record<string, unknown>): { by: CompareBy; amounts: number[] } | null {
  const by = COMPARE_BY.find((b) => b === data.by);
  const { amounts } = data;
  if (!by || !Array.isArray(amounts) || amounts.length !== 2 || amounts[0] === amounts[1]) return null;
  return amounts.every((n) => typeof n === "number" && Number.isFinite(n) && n > 0) ? { by, amounts } : null;
}

function measure(input: Input): Draft | null {
  const cols = columns(input, MAX_COUNT);
  if (!cols) return null;
  const items = cols.map((c) => ({ prop: c.prop, units: c.count }));
  return { body: { stage: "lineup", items }, beats: spread(input, items.length), onStage: items.map((i) => i.prop) };
}

/* ------------------------------ một vật lớn ------------------------------ */

const hero = (input: Input, value: HeroStage["hero"], count: number, onStage: PropKey[] = []): Draft => ({
  body: { stage: "hero", hero: value },
  beats: spread(input, count),
  onStage,
});

function clock(input: Input): Draft | null {
  let hour = pick(input.data, "hour", "h");
  let minute = pick(input.data, "minute", "m");
  if (hour === null) {
    for (const source of [input.topic, input.keyIdea]) {
      const all = tokens(source).join(" ");
      const m = all.match(/(\d+) giờ(?: (\d+) phút| (rưỡi))?/) ?? all.match(/kim ngắn chỉ (?:vào )?số (\d+)/);
      if (!m) continue;
      hour = Number(m[1]);
      minute ??= m[3] ? 30 : m[2] ? Number(m[2]) : 0;
      break;
    }
  }
  minute ??= 0;
  if (!within(hour, 0, 24) || !within(minute, 0, 59)) return null;
  return hero(input, { type: "clock", hour: hour % 12 || 12, minute }, 1);
}

const SPOKEN_PARTS: Record<string, number> = { "một nửa": 2, "một phần hai": 2, "một phần ba": 3, "một phần tư": 4, "một phần bốn": 4 };

function fraction(input: Input): Draft | null {
  let parts = pick(input.data, "parts", "denominator");
  let taken = pick(input.data, "shaded", "numerator", "taken");
  if (parts === null) {
    const all = tokens(`${input.topic} . ${input.keyIdea}`).join(" ");
    const spoken = Object.keys(SPOKEN_PARTS).find((s) => all.includes(s));
    if (spoken) {
      parts = SPOKEN_PARTS[spoken]!;
      taken ??= 1;
    }
  }
  taken ??= 1;
  if (!within(parts, 2, MAX_PIECES) || !within(taken, 0, parts)) return null;
  return hero(input, { type: "cake", parts, taken }, 1);
}

function shapes(input: Input): Draft | null {
  const named = known([...input.things, ...propsOf(`${input.topic} . ${input.keyIdea} . ${input.steps.join(" . ")}`)]);
  let list = named.filter((k) => k in PICTURE_CATEGORIES.shapes);
  // "Quả bóng hình gì?": chưa nói tới hình phẳng nào thì dựng chính vật được hỏi
  if (!list.length) list = known(input.things.length ? input.things : propsOf(input.topic));
  if (!list.length) return null;
  list = list.slice(0, MAX_ITEMS);
  return hero(input, { type: "shapes", shapes: list }, list.length, list);
}

function labeled(input: Input): Draft | null {
  const body = / cơ thể /.test(` ${tokens(input.topic).join(" ")} `);
  const prop = input.things[0] ?? (body ? "girl" : propOf(input.topic));
  if (!prop) return null;
  // solo: lời có nhắc tai, chân của con vật thì cũng không bày thêm hình tai, chân người
  const mentioned = input.data.solo === true ? [] : [...input.things.slice(1), ...propsOf(`${input.keyIdea} . ${input.steps.join(" . ")}`)];
  const parts = known(mentioned).filter((k) => k !== prop).slice(0, MAX_ITEMS);
  if (parts.length < 2) input.gaps.push("parts");
  return hero(input, { type: "thing", prop, parts }, parts.length, [...parts, prop]);
}

function phonics(input: Input): Draft | null {
  const parts = Array.isArray(input.data.parts) ? input.data.parts.map(str).filter(Boolean) : [];
  const word = str(input.data.word);
  if (!parts.length || parts.length > MAX_ITEMS || !word) return null;
  const tone = str(input.data.tone) || null;
  const prop = propOf(word);
  return { body: { stage: "blocks", parts, tone, word, prop }, beats: spread(input, parts.length), onStage: known([prop]) };
}

/* ------------------------------ đường đi, thiên nhiên ------------------------------ */

/** Từ khóa → hiệu ứng Diorama. */
const FX_WORDS: [string, string[]][] = [
  ["earth_orbit", ["quanh mặt trời"]], ["moon_orbit", ["quanh trái đất"]], ["earth_spin", ["trái đất quay", "tự quay"]],
  ["evaporate", ["bốc hơi", "hơi nước bay", "thành hơi", "nước bay lên"]], ["cloud_dark", ["mây nặng", "mây đen"]],
  ["cloud_form", ["thành mây", "đám mây", "mây"]], ["rain", ["mưa", "tưới nước", "giọt nước"]], ["snow", ["tuyết"]],
  ["lightning", ["chớp", "sấm", "sét"]], ["rainbow", ["cầu vồng", "bảy màu", "7 màu"]], ["wind", ["gió", "bão"]],
  ["river_flow", ["chảy ra biển", "chảy về biển"]], ["sprout", ["nảy mầm", "mọc mầm", "nhú mầm"]],
  ["seed", ["gieo hạt", "hạt giống", "hạt nằm"]], ["bloom", ["ra hoa", "nở hoa"]], ["fruit", ["ra quả", "kết trái", "đơm quả", "có quả"]],
  ["leaves_fall", ["lá rụng", "rụng lá"]], ["grow", ["cây con", "cây lớn", "lớn lên"]],
  ["night", ["ban đêm", "buổi tối", "trăng"]], ["sunset", ["buổi chiều", "hoàng hôn", "mặt trời lặn"]],
  ["day", ["buổi sáng", "buổi trưa", "ban ngày"]], ["sun_shine", ["mặt trời", "nắng"]],
  ["sink", ["chìm"]], ["float", ["nổi"]], ["swim", ["bơi"]],
];

const PLACES: [DioramaPlace, RegExp][] = [
  ["space", / (quanh mặt trời|quanh trái đất|trái đất quay|tự quay) /],
  ["garden", / (hạt giống|hạt xuống|hạt nảy|gieo hạt|nảy mầm|cây) /],
  ["pond", / (ếch|nòng nọc|chìm|nổi) /],
  ["coast", / (hơi nước|bốc hơi|biển|sông) /],
];

const POND_CREATURES: ReadonlySet<PropKey> = new Set(["egg", "tadpole", "frog", "fish"]);

function fxOf(step: string): string[] {
  const all = ` ${tokens(step).join(" ").replace(/đất sét|nổi bật|nổi tiếng/g, "")} `;
  return FX_WORDS.filter(([fx, words]) => fx in DIORAMA_FX && words.some((w) => all.includes(` ${w} `))).map(([fx]) => fx);
}

/** Chỉ vào thiên nhiên khi MỌI bước đều có hiệu ứng chạy được (ở ao: hoặc là con vật của ao). */
function nature(input: Input): { place: DioramaPlace; beats: Beat[] } | null {
  if (input.steps.length < 2) return null;
  const all = ` ${tokens(`${input.topic} . ${input.steps.join(" . ")}`).join(" ")} `;
  const place = PLACES.find(([, words]) => words.test(all))?.[0] ?? "meadow";
  const beats = input.steps.map((step): Beat => {
    const prop = place === "pond" ? propOf(step) : null;
    return { items: [], fx: resolveFx(fxOf(step), place), ...(prop ? { prop } : {}) };
  });
  const ok = beats.every((b) => b.fx!.length > 0 || (b.prop !== undefined && POND_CREATURES.has(b.prop)));
  return ok ? { place, beats } : null;
}

function trail(input: Input, loop: boolean): Draft | null {
  const { steps, things } = input;
  let props: (PropKey | null)[];
  if (steps.length) {
    const aligned = things.length === steps.length;
    props = steps.map((s, i) => (aligned ? things[i] : null) ?? propOf(s));
  } else {
    props = known(things).slice(0, MAX_ITEMS);
    if (props.length < 2) return numbered(input);
  }
  const blank = props.filter((p) => p === null).length;
  if (props.length < 2 || blank * 2 > props.length) return null;
  if (blank) input.gaps.push("beat_prop");
  const body: TrailStage = { stage: "trail", loop, nodes: props.map((prop) => ({ prop })) };
  return { body, beats: props.map((_, i) => ({ items: [i] })), onStage: known(props) };
}

/** "Một tuần có 7 ngày": bảy viên đá đánh số. */
function numbered(input: Input): Draft | null {
  if (input.plan.kind !== "timeline") return null;
  const said = tokens(input.keyIdea).join(" ").match(/(\d+) (ngày|tháng|mùa|buổi)/);
  const count = pick(input.data, "count") ?? (said ? Number(said[1]) : null);
  if (!within(count, 2, MAX_STONES)) return null;
  const nodes = range(count).map((i) => ({ prop: null, number: i + 1 }));
  return { body: { stage: "trail", loop: false, nodes }, beats: spread(input, count), onStage: [] };
}

function natureOrTrail(input: Input): Draft | null {
  const loop = input.plan.kind === "cycle";
  const scene = nature(input);
  if (!scene) return trail(input, loop);
  return {
    body: { stage: "nature", place: scene.place, loop },
    beats: scene.beats,
    onStage: known(scene.beats.map((b) => b.prop ?? null)),
    nature: scene,
  };
}

/* ------------------------------ tổng ------------------------------ */

const BUILDERS: Record<VisualPlan["kind"], (input: Input) => Draft | null> = {
  counting,
  number_line: numberLine,
  part_whole: partWhole,
  equal_groups: equalGroups,
  fraction,
  process_steps: natureOrTrail,
  cycle: natureOrTrail,
  labeled_scene: labeled,
  compare,
  timeline: (input) => trail(input, false),
  clock,
  shapes,
  phonics,
  sorting,
  measure,
  pictograph,
  food_chain: (input) => trail(input, false),
};

function read(plan: VisualPlan): Input {
  const raw = plan as VisualPlan & { things?: unknown };
  const list = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
  const topic = str(raw.topic);
  const keyIdea = str(raw.keyIdea);
  const steps = list(raw.steps).slice(0, MAX_ITEMS);
  const data = raw.data && typeof raw.data === "object" && !Array.isArray(raw.data) ? raw.data : {};
  return {
    plan,
    data,
    topic,
    keyIdea,
    steps,
    things: list(raw.things).slice(0, MAX_ITEMS).map(propOf),
    text: [topic, keyIdea, ...steps].join(" . "),
    gaps: [],
  };
}

export function compileStage(plan: VisualPlan): StageScript | null {
  try {
    if (!Object.hasOwn(BUILDERS, plan.kind)) return null;
    const input = read(plan);
    const draft = BUILDERS[plan.kind](input);
    if (!draft) return null;
    const { quiz, gap } = buildQuiz(plan, { onStage: draft.onStage, nature: draft.nature }, draft.badMath ?? false);
    if (gap) input.gaps.push("choices");
    if (draft.badMath) input.gaps.push("bad_math");
    return { v: 1, kind: plan.kind, beats: draft.beats, quiz, gaps: input.gaps, ...draft.body };
  } catch {
    // dữ liệu rác từ model: thà không có hình
    return null;
  }
}
