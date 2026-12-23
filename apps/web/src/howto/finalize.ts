import { snapTree } from "./palette";
import { sanitizeSvg } from "./sanitize";
import { normalizeSteps, type HowtoGuide, type RawGuide } from "./schema";

/** RawGuide (chuỗi SVG chưa lọc) → HowtoGuide an toàn. null nếu không còn đủ để vẽ. */
export function finalizeGuide(raw: RawGuide): HowtoGuide | null {
  const parts = raw.parts
    .map((p) => ({ id: p.id, label: p.label, enter: p.enter, nodes: snapTree(sanitizeSvg(p.svg)) }))
    .filter((p, i, all) => p.nodes.length > 0 && all.findIndex((q) => q.id === p.id) === i);
  if (!parts.length) return null;
  const steps = normalizeSteps(parts, raw.steps);
  if (!steps) return null;
  return { title: raw.title, summary: raw.summary, parts, steps };
}
