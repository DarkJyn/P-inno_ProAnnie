/**
 * Ghép format có sẵn với component của gói: điều bé hỏi (`PackAsk`) + dữ liệu gói → kế hoạch vẽ và sự thật cho từng bước.
 * Hàm thuần, không model. Con nào hơn, đáp án nào đúng đều do code quyết, model chỉ viết lời theo `facts`.
 */
import type { VisualPlan } from "@proannie/contracts";
import { componentsOf } from "@/packs/registry";
import { realSize } from "@/world/desk/stages/sizes";
import type { Amount, PackComponent, TopicPack } from "@/packs/types";

export type AskBy = "size" | "weight" | "height" | "length" | "speed" | "group" | "eats" | "count" | "parts" | "stages" | "open";
export interface PackAsk {
  by: AskBy;
  /** Mã component, theo thứ tự bé nhắc. */
  components: string[];
  /** Vật bé nhắc mà gói chưa có. */
  missing: string[];
  group?: { key: string; values: string[] };
  count?: string;
}
/** facts[i] là điều đúng phải nói ở plan.steps[i]. */
export type Fact = { plan: VisualPlan; facts: string[] } | { gap: "missing" | "no_data" };

/** Số lớn chưa tới chừng này lần số bé: coi như bằng nhau, vì số liệu chỉ là mức thường gặp. */
export const CLOSE = 1.25;
/** Con vật ghi tốc độ chạy hết sức, xe ghi tốc độ chạy thường: khác gói thì phải hơn hẳn chừng này lần mới dám nói. */
const CROSS_SPEED = 3;
/** Cân nặng hơn hẳn chừng này lần mà hình lại ngược: không nói "gần bằng nhau" được. */
const CLEAR = 2.5;
const PER_BASKET = 3;
export const COMPARE: Partial<Record<AskBy, { amount: Amount; more: string; less: string }>> = {
  // to nhỏ: so theo cân nặng, và chỉ đứng cạnh nhau chứ không lên cân
  size: { amount: "weightKg", more: "to hơn", less: "nhỏ hơn" },
  weight: { amount: "weightKg", more: "nặng hơn", less: "nhẹ hơn" },
  height: { amount: "heightCm", more: "cao hơn", less: "thấp hơn" },
  length: { amount: "lengthCm", more: "dài hơn", less: "ngắn hơn" },
  speed: { amount: "speedKmh", more: "nhanh hơn", less: "chậm hơn" },
};
/** Phương án sai không thể đúng lây: không con nào ăn được, không gì lớn lên thành. */
const NEVER = ["Hòn đá", "Quả bóng"];

type Known = PackComponent & { key: string; pack: string };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const named = (c: PackComponent) => c.names[0]!;
const listed = (cs: PackComponent[]) => cap(cs.map(named).join(", "));

export function buildFact(ask: PackAsk, packs: readonly TopicPack[]): Fact {
  const no = { gap: "no_data" } as const;
  if (ask.missing.length) return { gap: "missing" };
  const all: Known[] = Object.entries(componentsOf(packs)).map(([key, c]) => ({ ...c, key }));
  const find = (key: string) => all.find((c) => c.key === key);
  const asked = [...new Set(ask.components)].map(find);
  if (asked.some((c) => !c)) return no;
  const cs = asked as Known[];
  const which = (c: Known) => packs.find((p) => p.id === c.pack)!.which;
  const fact = (kind: VisualPlan["kind"], topic: string, keyIdea: string, beats: [step: string, fact: string][], rest: Partial<VisualPlan>): Fact => ({
    plan: { topic, ageBand: "5-6", kind, keyIdea, steps: beats.map((b) => b[0]), ...rest },
    facts: beats.map((b) => b[1]),
  });
  const choose = (question: string, answer: string, wrong: string[]) => ({ quiz: { question, kind: "choose" as const, answer: cap(answer), choices: [answer, ...wrong].map(cap) } });

  const compare = COMPARE[ask.by];
  if (compare) {
    const [a, b] = cs;
    const [x, y] = [a?.amounts?.[compare.amount], b?.amounts?.[compare.amount]];
    if (cs.length !== 2 || !a || !b || !x || !y) return no;
    const question = `${cap(named(a))} với ${named(b)}, ${which(a) === which(b) ? which(a) : "cái nào"} ${compare.more}?`;
    const intro: [string, string][] = [[cap(named(a)), `Đây là ${named(a)}.`], [cap(named(b)), `Đây là ${named(b)}.`]];
    const things = [named(a), named(b)];
    const ratio = Math.max(x, y) / Math.min(x, y);
    const [big, small] = x > y ? [a, b] : [b, a];
    // xe chạy thường mà đã hơn hẳn con vật chạy hết sức thì chắc chắn đúng; ngược lại thì phải hơn rất xa
    if (ask.by === "speed" && a.pack !== b.pack && ratio <= (packs.find((p) => p.id === big.pack)!.topSpeed ? CROSS_SPEED : CLOSE)) return { gap: "missing" };
    const looksRight = ask.by !== "size" || realSize(big.prop) > realSize(small.prop) * CLOSE;
    if (!looksRight && ratio >= CLEAR) return { gap: "missing" };
    if (ratio <= CLOSE || !looksRight) {
      const same = `${cap(named(a))} và ${named(b)} gần bằng nhau, không bên nào ${compare.more} hẳn.`;
      return fact("compare", question, same, [...intro, ["Gần bằng nhau", same]], { things });
    }
    const [win, lose] = [big, small];
    const result = `${cap(named(win))} ${compare.more} ${named(lose)}.`;
    return fact("compare", question, result, [...intro, [result.slice(0, -1), `${result} ${cap(named(lose))} ${compare.less}.`]], { things, ...(ask.by === "size" ? {} : { data: { by: ask.by, amounts: [x, y] } }), ...choose(question, named(win), [named(lose)]) });
  }

  /** Mỗi giá trị một giỏ. Con bé nhắc tới đứng đầu giỏ của nó. */
  const sort = (key: string, values: string[], quizOn: number): Fact => {
    const has = all.filter((c) => c.groups?.[key]);
    const own = cs.flatMap((c) => c.groups?.[key] ?? []);
    if (cs.some((c) => !c.groups?.[key])) return no;
    const every = [...new Set(has.flatMap((c) => c.groups![key]!))];
    const picked = [...new Set([...own, ...values])];
    if (!picked.length || picked.some((v) => !every.includes(v))) return no;
    // chỉ hỏi một bên thì thêm một bên khác để bé thấy sự khác nhau
    if (picked.length < 2) picked.push(...every.filter((v) => !picked.includes(v)).slice(0, 1));
    const shown = picked.slice(0, 3);
    const baskets = shown.map((v) => {
      const only = has.filter((c) => c.groups![key]!.filter((x) => shown.includes(x)).join() === v);
      return [...cs.filter((c) => only.includes(c)), ...only.filter((c) => !cs.includes(c))].slice(0, PER_BASKET);
    });
    if (baskets.length < 2 || baskets.some((b) => !b.length)) return no;
    const on = Math.min(quizOn, baskets.length - 1);
    const wrong = baskets.filter((_, i) => i !== on).flat().slice(0, 2);
    const question = `${cap(which(baskets[on]![0]!))} ${key} ${shown[on]}?`;
    // đủ hai phương án sai thì bộ dựng câu đố không tự thêm con cùng giỏ với đáp án
    const quiz = wrong.length === 2 || baskets[on]!.length === 1 ? choose(question, named(baskets[on]![0]!), wrong.map(named)) : {};
    return fact(
      "sorting",
      `${cap(which(baskets[0]![0]!))} ${shown.map((v) => `${key} ${v}`).join(", ")}?`,
      shown.map((v, i) => `${listed(baskets[i]!)} ${key} ${v}.`).join(" ").slice(0, 200),
      shown.map((v, i) => [cap(`${key} ${v}`), `${listed(baskets[i]!)} ${key} ${v}.`]),
      { data: { groups: baskets.map((b) => b.map(named)) }, ...quiz },
    );
  };

  if (ask.by === "group") return ask.group ? sort(ask.group.key, ask.group.values, 0) : no;

  const [c] = cs;
  if (!c || cs.length !== 1) return no;
  const name = named(c);

  if (ask.by === "eats") {
    // Con ăn thịt: chỉ nói "ăn thịt" và đối chiếu với nhóm ăn cỏ, không nêu và không chiếu con vật bị ăn.
    if (!c.eats?.length) return c.groups?.["ăn"] ? sort("ăn", ["thịt", "cỏ"], c.groups["ăn"].includes("thịt") ? 1 : 0) : no;
    const food = c.eats[0]!;
    return fact("food_chain", `${cap(name)} ăn gì?`, `${cap(name)} thích ăn ${c.eats.join(", ")}.`, [
      [cap(food), `${cap(food)} là món ${name} thích.`],
      [cap(name), `${cap(name)} ăn ${c.eats.join(", ")}.`],
    ], { things: [food, name], ...choose(`${cap(name)} thích ăn gì?`, food, NEVER) });
  }
  if (ask.by === "count") {
    const n = ask.count ? c.counts?.[ask.count] : undefined;
    if (!n) return no;
    const noun = ask.count!.split(" ")[0]!;
    const detail = n === 4 ? `: hai ${noun} trước, hai ${noun} sau` : noun === "bánh" && n === 2 ? ": một bánh trước, một bánh sau" : "";
    const question = `${cap(name)} có mấy ${ask.count}?`;
    return fact("labeled_scene", question, "Mình cùng đếm nhé.", [
      ["Nhìn thật kỹ", `Mình cùng nhìn ${ask.count} của ${name}.`],
      ["Đếm cùng Annie", `${cap(name)} có ${n} ${ask.count}${detail}.`],
    ], { things: [name], data: { solo: true }, quiz: { question, kind: "count", answer: String(n) } });
  }
  if (ask.by === "parts") {
    if (!c.parts?.length) return no;
    return fact("labeled_scene", `${cap(name)} có gì đặc biệt?`, `${cap(name)} có ${c.parts.map((p) => p.name).join(", ")}.`, c.parts.map((p) => [cap(p.name), `${cap(name)} dùng ${p.name} để ${p.use}.`]), { things: [name], data: { solo: true } });
  }
  if (ask.by === "stages") {
    // hỏi từ "gà con" thì kể chuyện của con gà
    const grown = c.stages ? c : all.find((o) => o.stages?.includes(c.key));
    const line = grown?.stages?.map(find);
    if (!grown || !line || line.some((s) => !s)) return no;
    const names = (line as Known[]).map(named);
    const question = `Cuối cùng ${names[0]} lớn lên thành gì?`;
    return fact("process_steps", `${cap(named(grown))} lớn lên thế nào?`, `${cap(names.join(" → "))}.`, names.map((n, i) => [cap(n), i ? `Rồi ${names[i - 1]} thành ${n}.` : `Lúc đầu là ${n}.`]), { things: names, ...choose(question, named(grown), NEVER) });
  }
  return no;
}

