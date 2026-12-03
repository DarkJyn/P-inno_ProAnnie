/**
 * Post-processing patches for a finished OpenUI Lang program. Each patch is one or more extra
 * statements to APPEND: the parser's "last definition wins" rule makes them override the earlier
 * definition, so already-streamed text never has to be rewritten on the client.
 */
import { createParser, type LibraryJSONSchema, type Parser } from "@openuidev/lang-core";
import type { VisualPlan } from "@proannie/contracts";

interface Node {
  type: "element";
  typeName: string;
  statementId?: string;
  props: Record<string, unknown>;
  hasDynamicProps?: boolean;
}

const parsers = new WeakMap<object, Parser>();
function parse(text: string, schema: object): Node | null {
  let p = parsers.get(schema);
  if (!p) {
    p = createParser(schema as LibraryJSONSchema, "Scene");
    parsers.set(schema, p);
  }
  try {
    const r = p.parse(text);
    return r.meta.incomplete ? null : ((r.root as unknown as Node | null) ?? null);
  } catch {
    return null;
  }
}

const isNode = (v: unknown): v is Node =>
  !!v && typeof v === "object" && (v as Node).type === "element" && typeof (v as Node).typeName === "string";

/** Positional prop order of a component, from the library JSON schema (= Zod key order). */
function propOrder(schema: object, typeName: string): string[] | null {
  const def = (schema as { $defs?: Record<string, { properties?: Record<string, unknown> }> }).$defs?.[typeName];
  return def?.properties ? Object.keys(def.properties) : null;
}

class Unserializable extends Error {}
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Serialize a value to OpenUI Lang. Nodes that have their own statement are emitted as references
 * (except `self`, the statement being redefined). Anything dynamic/unknown throws Unserializable.
 */
function ser(v: unknown, schema: object, self?: Node): string {
  if (v === null) return "null";
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Unserializable();
    return String(v);
  }
  if (typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `[${v.map((x) => ser(x, schema)).join(", ")}]`;
  if (isNode(v)) {
    if (v !== self && v.statementId) return v.statementId;
    if (v.hasDynamicProps) throw new Unserializable();
    const order = propOrder(schema, v.typeName);
    if (!order) throw new Unserializable();
    const args = order.map((k) => v.props[k]);
    while (args.length && args[args.length - 1] === undefined) args.pop();
    return `${v.typeName}(${args.map((a) => (a === undefined ? "null" : ser(a, schema))).join(", ")})`;
  }
  if (typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
    const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined);
    if (entries.some(([k]) => !IDENT.test(k))) throw new Unserializable();
    return `{${entries.map(([k, x]) => `${k}: ${ser(x, schema)}`).join(", ")}}`;
  }
  throw new Unserializable();
}

/** `id = Component(...)` for a node that owns a statement, or "" if it can't be serialized. */
function statement(node: Node, schema: object): string {
  if (!node.statementId) return "";
  try {
    return `${node.statementId} = ${ser(node, schema, node)}`;
  } catch (e) {
    if (e instanceof Unserializable) return "";
    throw e;
  }
}

/** Same normalization as EduKit's Quiz: NFC, trim, lowercase, collapse spaces, drop final punctuation. */
export function normalizeAnswer(v: unknown): string {
  return String(v ?? "")
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?。]+$/u, "");
}

const choiceLabel = (c: unknown): string =>
  typeof c === "string" ? c : c && typeof c === "object" && "label" in c ? String((c as { label: unknown }).label ?? "") : "";

/** Return the patched Quiz props, or null when the quiz is already solvable / can't be fixed. */
function fixQuizProps(props: Record<string, unknown>, planAnswer: string): Record<string, unknown> | null {
  const choices = Array.isArray(props.choices) ? props.choices : null;
  if (!choices?.length) return null;
  const labels = choices.map(choiceLabel);
  const answer = normalizeAnswer(props.answer);
  if (answer && labels.some((l) => normalizeAnswer(l) === answer)) return null;
  const i = labels.findIndex((l) => normalizeAnswer(l) === normalizeAnswer(planAnswer));
  if (i !== -1) return { ...props, answer: labels[i] };
  // The plan's answer isn't offered either: make it the last choice so exactly one choice is right.
  return { ...props, choices: [...choices.slice(0, -1), planAnswer], answer: planAnswer };
}

/**
 * Walk the tree from `root`, let `patch` replace the props of any node (null = leave it), and return the
 * corrective statements (newline-joined, "" if nothing changed). A node with its own statement is
 * redefined directly; an inline node redefines its nearest ancestor statement.
 */
function redefine(root: Node, schema: object, patch: (node: Node, props: Record<string, unknown>) => Record<string, unknown> | null): string {
  const out = new Map<string, string>(); // statementId → corrected statement (deduped)
  const visit = (v: unknown, owner: Node): unknown => {
    if (Array.isArray(v)) {
      let changed = false;
      const arr = v.map((x) => {
        const y = visit(x, owner);
        if (y !== x) changed = true;
        return y;
      });
      return changed ? arr : v;
    }
    if (!isNode(v)) return v;
    const nextOwner = v.statementId ? v : owner;
    let props = v.props;
    for (const [k, p] of Object.entries(v.props)) {
      const q = visit(p, nextOwner);
      if (q !== p) props = { ...props, [k]: q };
    }
    props = patch(v, props) ?? props;
    if (props === v.props) return v;
    const patched: Node = { ...v, props };
    if (v.statementId) {
      const s = statement(patched, schema);
      if (s) out.set(v.statementId, s);
      return v; // the redefinition handles it; parents keep referencing it by name
    }
    return patched; // inline: bubble up to the owning statement
  };

  const patchedRoot = visit(root, root);
  if (patchedRoot !== root && isNode(patchedRoot)) {
    const s = statement(patchedRoot, schema);
    if (s) out.set(patchedRoot.statementId!, s);
  }
  return [...out.values()].join("\n");
}

/**
 * Find Quiz components whose `answer` matches none of their choices (unsolvable for the child)
 * and return corrective statements (newline-joined, "" if nothing to fix):
 * - plan.quiz.answer is among the choices → answer := that choice's label;
 * - otherwise → the last choice is replaced by plan.quiz.answer, which becomes the answer.
 * A Quiz with its own statement is redefined directly; an inline Quiz redefines its nearest
 * ancestor statement. Without plan.quiz nothing is patched (EduKit's Quiz then treats it as ungraded).
 */
export function quizAnswerFix(text: string, schema: object, plan: VisualPlan): string {
  const planAnswer = plan.quiz?.answer?.trim();
  if (!planAnswer) return "";
  const root = parse(text, schema);
  if (!root) return "";
  return redefine(root, schema, (node, props) => (node.typeName === "Quiz" ? fixQuizProps(props, planAnswer) : null));
}

/** Verdict of the domain check for one Diorama (see `@proannie/edukit/rules` → checkDiorama). */
export interface DioramaVerdict {
  /** false = the picture does not match the plan (wrong number of steps): use the fallback. */
  ok: boolean;
  /** Number of unknown keys (counted only; the picture still draws). */
  unknown: number;
  /** In-scene quiz: none / fine / cannot be asked in the scene / must be removed (the plan has no quiz) / key that should become `answer`. */
  quiz: "none" | "ok" | "drop" | "remove" | { answer: string };
  /** Present when the step count was off by one: the repaired step list to draw instead. */
  steps?: unknown[];
}
export type DioramaCheck = (props: { place?: unknown; steps?: unknown; quiz?: unknown }, plan: VisualPlan) => DioramaVerdict;

export interface DioramaFix {
  ok: boolean;
  /** Corrective statements to append ("" if none). */
  fix: string;
  unknown: number;
  /** Dioramas whose in-scene quiz cannot be asked. */
  dropped: number;
  /** Dioramas in the program. */
  found: number;
  /** Dioramas whose step list was repaired to match the plan. */
  repaired: number;
}

/**
 * Run the injected domain check on every Diorama of a valid program. A wrong quiz key that the check
 * could map to a real one is corrected by appending a redefinition (last definition wins).
 * A throwing check is treated as "fine": a helper bug must never cost the child a good picture.
 */
export function dioramaFix(text: string, schema: object, plan: VisualPlan, check: DioramaCheck): DioramaFix {
  const res: DioramaFix = { ok: true, fix: "", unknown: 0, dropped: 0, found: 0, repaired: 0 };
  const root = parse(text, schema);
  if (!root) return res;
  try {
    res.fix = redefine(root, schema, (node, props) => {
      if (node.typeName !== "Diorama") return null;
      const v = check(props, plan);
      res.found++;
      res.unknown += v.unknown;
      if (!v.ok) res.ok = false;
      if (v.quiz === "drop") res.dropped++;
      let next: Record<string, unknown> | null = null;
      if (Array.isArray(v.steps)) {
        res.repaired++;
        next = { ...props, steps: v.steps };
      }
      if (v.quiz === "remove") next = { ...(next ?? props), quiz: undefined };
      else if (typeof v.quiz === "object") next = { ...(next ?? props), quiz: v.quiz.answer };
      return next;
    });
  } catch {
    return { ok: true, fix: "", unknown: 0, dropped: 0, found: res.found, repaired: 0 };
  }
  return res;
}

/** Clean a plan topic into a Scene title: one line, ≤ max code points. */
function cleanTitle(title: string, max: number): string {
  const one = title.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
  const cps = [...one];
  return cps.length <= max ? one : cps.slice(0, max - 1).join("").trimEnd() + "…";
}

/**
 * Statement redefining the program's root Scene with `title` (≤ 40 chars, one line, quotes
 * escaped), keeping every other argument (children stay references). "" if not possible.
 * Used on fallback fixtures so the generic picture at least carries the child's question.
 */
export function retitleRoot(program: string, schema: object, title: string, maxChars = 40): string {
  const t = cleanTitle(title, maxChars);
  if (!t) return "";
  const root = parse(program, schema);
  if (!root || root.typeName !== "Scene" || !root.statementId) return "";
  return statement({ ...root, props: { ...root.props, title: t } }, schema);
}
