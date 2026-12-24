/** Câu đố của một kế hoạch → các vật bé chạm được. Nghi ngờ đáp án/phương án sai thì chuyển sang trả lời bằng lời. */
import type { VisualPlan } from "@proannie/contracts";
import { quizOptions, sceneAt } from "../diorama/state";
import { DIORAMA_TARGETS, type DioramaPlace } from "../diorama/vocab";
import { PICTURE_CATEGORIES } from "../pictures/keys";
import { numberOf, str } from "./numbers";
import type { Beat, PropKey, StageChoice, StageQuiz } from "./types";
import { hitsIn, labelOf, nounOf, tokens } from "./vocab";

export interface QuizScene {
  /** Vật đang có trên sân khấu. */
  onStage: PropKey[];
  nature?: { place: DioramaPlace; beats: Beat[] };
}

const MAX_CHOICES = 3;
const UNIT = "(?: (giờ|cái|quả|trái|con|cạnh|góc|phần|bước|màu|ngày|bạn|viên|chiếc|bông|ô|mùa|tháng|nhóm))?";
const NUMERIC = new RegExp(`^(\\d+|một|hai|ba|bốn|tư|năm|sáu|bảy|tám|chín|mười)${UNIT}$`);
const EITHER = /(?:^| )(\d+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười) hay (?:là )?(\d+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)(?: |$)/;

/** Các tuổi của cùng một con vật. Trứng thuộc cả ba vòng đời. */
const LIFE_CYCLES: PropKey[][] = [
  ["egg", "tadpole", "frog"],
  ["egg", "caterpillar", "cocoon", "chrysalis", "butterfly"],
  ["egg", "chick", "chicken"],
];
/** Phương án sai cho câu hỏi vòng đời: con vật khác hẳn, không nở từ trứng nên không thể đúng lây. */
const STRANGERS: PropKey[] = ["rabbit", "cat", "pig", "dog", "cow"];

/** Hai vật mà cả hai đều có thể đúng cho cùng một câu hỏi: không đặt cạnh nhau. */
const CONFUSABLE: PropKey[][] = [
  ...LIFE_CYCLES,
  ["sun", "sunrise", "hot-day"], ["sea", "water-drop", "rain", "glass-water"], ["plant", "sprout", "tree", "seed"],
  ["thunder", "lightning"], ["moon", "night"], ["cup", "glass-water"], ["boat", "ship"], ["flower", "sunflower"],
  ["cake", "cookie", "bread", "pizza"], ["square", "rectangle"], ["leg", "foot"], ["hand", "arm"], ["ball", "balloon"],
];
const confusable = (a: PropKey, b: PropKey) => a === b || CONFUSABLE.some((g) => g.includes(a) && g.includes(b));

/** Chỉ những nhóm mà "vật khác cùng nhóm" chắc chắn là sai. */
const PEERS: PropKey[][] = [
  Object.keys(PICTURE_CATEGORIES.animals),
  Object.keys(PICTURE_CATEGORIES.food),
  Object.keys(PICTURE_CATEGORIES.vehicles),
  Object.keys(PICTURE_CATEGORIES.shapes),
  ["eye", "ear", "nose", "mouth", "hand", "foot"],
];
/** Câu hỏi so sánh, thứ tự hay đặc điểm: nhiều vật cùng nhóm cũng đúng được. */
const OPEN_QUESTION = /(^| )(biết|sống|ăn|bay|bơi|hơn|nhất|nhiều|ít|trước|sau|đầu tiên|cuối|thích)( |$)/;
/** Trong câu hỏi vòng đời, từ chỉ thứ tự ("đầu tiên", "sau cùng") không làm con vật khác thành đúng. */
const OPEN_TRAIT = /(^| )(biết|sống|ăn|bay|bơi|hơn|nhất|nhiều|ít|thích)( |$)/;

/** Xoay vòng ổn định theo câu hỏi để đáp án đúng không luôn đứng đầu. */
function shuffle<T>(list: T[], seed: string): T[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const r = h % list.length;
  return [...list.slice(r), ...list.slice(0, r)];
}

const TONES = /[\u0300\u0301\u0303\u0309\u0323]/g;

/** Ba tiếng chỉ khác dấu thanh. Rỗng khi không chắc vị trí đặt dấu. */
function toneVariants(word: string): string[] {
  const nfd = word.normalize("NFD");
  const marked = nfd.search(TONES);
  let head: string;
  let tail: string;
  if (marked >= 0) {
    head = nfd.slice(0, marked);
    tail = nfd.slice(marked + 1);
  } else {
    const vowels = [...word.matchAll(/[aeiouyăâêôơư]/g)];
    if (vowels.length !== 1) return [];
    const cut = word.slice(0, vowels[0]!.index + 1).normalize("NFD").length;
    head = nfd.slice(0, cut);
    tail = nfd.slice(cut);
  }
  // tiếng khép bằng c, ch, p, t chỉ mang dấu sắc hoặc nặng
  const marks = /(c|ch|p|t)$/.test(tail) ? ["\u0301", "\u0323"] : ["", "\u0301", "\u0300", "\u0309"];
  return marks.map((m) => (head + m + tail).normalize("NFC"));
}

export function buildQuiz(plan: VisualPlan, scene: QuizScene, badMath: boolean): { quiz: StageQuiz | null; gap: boolean } {
  const q = plan.quiz as { question?: unknown; answer?: unknown; choices?: unknown } | undefined;
  const question = str(q?.question);
  const answer = str(q?.answer);
  if (!question || !answer) return { quiz: null, gap: false };

  const done = (mode: StageQuiz["mode"], choices: StageChoice[]) => ({ quiz: { question, mode, choices }, gap: false });
  const voice = () => ({ quiz: { question, mode: "voice" as const, choices: [] }, gap: !badMath });
  if (badMath) return voice();

  const given = Array.isArray(q!.choices) ? q!.choices.map(str).filter(Boolean) : [];
  const asked = tokens(question).join(" ");
  const said = tokens(answer).join(" ");
  const props = (choices: StageChoice[]) => done("props", shuffle(choices, question + answer));

  // đáp án gồm từ hai vật trở lên: chạm một vật không trả lời được
  if (new Set(hitsIn(tokens(answer)).map((h) => h.key)).size > 1 || /(^| )(và|với) /.test(said)) return voice();

  const noun = nounOf(answer);

  if (scene.nature) {
    const { place, beats } = scene.nature;
    const last = sceneAt(place, beats.map((b) => ({ fx: b.fx, picture: b.prop })), beats.length);
    const key = Object.keys(DIORAMA_TARGETS).find((k) => {
      const t = DIORAMA_TARGETS[k]!;
      return (tokens(t.label).join(" ") === said || (noun !== null && t.picture === noun)) && quizOptions(last, k).length > 1;
    });
    if (key) {
      return done("scene", quizOptions(last, key).map((k) => ({ label: DIORAMA_TARGETS[k]!.label, correct: k === key, target: k })));
    }
  }

  const numeric = said.match(NUMERIC);
  if (numeric) {
    const value = numberOf(numeric[1]!)!;
    const unit = numeric[2] ? ` ${numeric[2]}` : "";
    const clock = plan.kind === "clock" && value >= 1 && value <= 12;
    const [min, max] = clock ? [1, 12] : [0, 20];
    if (value > max) return voice();
    const fits = (n: number | null): n is number => n !== null && n !== value && n >= min && n <= max;
    const either = asked.match(EITHER);
    const pair = either ? [numberOf(either[1]!)!, numberOf(either[2]!)!] : [];
    let others: number[];
    if (pair.includes(value)) others = pair.filter(fits);
    else {
      others = [...new Set(given.map((g) => numberOf(tokens(g)[0] ?? "")).filter(fits))].slice(0, MAX_CHOICES - 1);
      for (const d of [-1, 1, -2, 2]) {
        if (others.length >= MAX_CHOICES - 1) break;
        const n = value + d;
        // số 0 chỉ làm phương án sai khi không còn số nào khác
        if (fits(n) && n > 0 && !others.includes(n)) others.push(n);
      }
    }
    if (!others.length) return voice();
    const all = [value, ...others].sort((a, b) => a - b);
    return done("props", all.map((n) => ({ label: n === value ? answer : `${n}${unit}`, correct: n === value, number: n })));
  }

  if (plan.kind === "phonics") {
    const word = str((plan.data as { word?: unknown } | undefined)?.word);
    const lower = answer.normalize("NFC").toLowerCase();
    // chỉ khi đáp án là một tiếng được ghép, không phải tên dấu
    const spelling = !/\s/.test(lower) && (lower === word.normalize("NFC").toLowerCase() || /(tiếng|chữ) gì/.test(asked));
    if (!spelling) return voice();
    const own = given.filter((g) => !/\s/.test(g));
    const others = [...new Set([...own, ...toneVariants(lower)].map((g) => g.normalize("NFC").toLowerCase()))]
      .filter((g) => g !== lower)
      .slice(0, MAX_CHOICES - 1);
    if (!others.length) return voice();
    return props([answer, ...others].map((g) => ({ label: g, correct: g === answer, glyph: g })));
  }

  if (noun) {
    const picked: { key: PropKey; label: string }[] = [];
    const add = (key: PropKey | null, label?: string) => {
      if (!key || picked.length >= MAX_CHOICES - 1 || confusable(key, noun) || picked.some((p) => confusable(p.key, key))) return;
      picked.push({ key, label: label ?? labelOf(key) });
    };
    for (const g of given) add(nounOf(g), g);
    for (const k of scene.onStage) add(k);
    // hỏi về vòng đời: đáp án có tuổi khác của chính nó trên sân khấu hoặc ngay trong câu hỏi
    const around = [...scene.onStage, ...hitsIn(tokens(question)).map((h) => h.key)];
    const lifeCycle = LIFE_CYCLES.some((c) => c.includes(noun) && around.some((k) => k !== noun && c.includes(k)));
    if (lifeCycle) {
      if (!OPEN_TRAIT.test(asked)) for (const k of shuffle(STRANGERS, question)) add(k);
    } else if (!picked.length && !OPEN_QUESTION.test(asked)) {
      const peers = PEERS.find((p) => p.includes(noun)) ?? [];
      // lấy các vật đứng sau đáp án trong nhóm, ổn định giữa các lần chạy
      const from = peers.indexOf(noun);
      for (let i = 1; i < peers.length; i++) add(peers[(from + i) % peers.length]!);
    }
    if (picked.length) {
      return props([{ label: answer, correct: true, prop: noun }, ...picked.map((p) => ({ label: p.label, correct: false, prop: p.key }))]);
    }
  }
  return voice();
}
