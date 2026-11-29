/**
 * Lọc SVG do model viết thành cây JSON an toàn (whitelist). Không bao giờ trả lại chuỗi thô:
 * client dựng cây bằng React nên không có `innerHTML`, không script, không href, không url(), không style/event.
 * Thẻ lạ bị bỏ cả cây con; chữ chỉ giữ bên trong <text>/<tspan>.
 */
import type { SvgNode } from "./schema";

const TAGS = new Set(["g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "text", "tspan"]);
const TEXT_TAGS = new Set(["text", "tspan"]);
const REQUIRED: Record<string, string> = { path: "d", polygon: "points", polyline: "points" };

const NUM = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?(px|%)?$/i;
const PATH = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]{1,5000}$/;
const POINTS = /^[0-9eE.,\s+-]{1,3000}$/;
const TRANSFORM = /^(\s*(translate|rotate|scale|matrix|skewX|skewY)\(\s*[-\d.eE,\s]+\)\s*,?)+$/;
const COLOR = /^(none|currentColor|transparent|#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,20}|rgba?\(\s*[\d.\s,%]+\))$/;

const ATTRS: Record<string, (v: string) => boolean> = {
  d: (v) => PATH.test(v),
  points: (v) => POINTS.test(v),
  transform: (v) => v.length <= 300 && TRANSFORM.test(v),
  fill: (v) => COLOR.test(v),
  stroke: (v) => COLOR.test(v),
  "stroke-linecap": (v) => /^(butt|round|square)$/.test(v),
  "stroke-linejoin": (v) => /^(miter|round|bevel)$/.test(v),
  "stroke-dasharray": (v) => /^[\d.\s,]{1,60}$/.test(v),
  "fill-rule": (v) => /^(nonzero|evenodd)$/.test(v),
  "text-anchor": (v) => /^(start|middle|end)$/.test(v),
  "dominant-baseline": (v) => /^(auto|middle|central|hanging)$/.test(v),
  "font-weight": (v) => /^(normal|bold|[1-9]00)$/.test(v),
};
for (const a of ["cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "dx", "dy", "width", "height", "stroke-width", "opacity", "fill-opacity", "stroke-opacity", "font-size"]) {
  ATTRS[a] = (v) => NUM.test(v);
}

const MAX_NODES = 500;
const MAX_DEPTH = 10;

function decode(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d{1,6});/g, (_, n) => {
      const c = Number(n);
      return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : "";
    })
    .replace(/&amp;/g, "&");
}

const ATTR_RE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;

function parseAttrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of raw.matchAll(ATTR_RE)) {
    const name = m[1].toLowerCase();
    const check = ATTRS[name];
    if (!check) continue;
    const value = decode((m[2] ?? m[3] ?? m[4] ?? "").trim());
    if (/url\s*\(|javascript:|expression\s*\(/i.test(value)) continue;
    if (check(value)) out[name] = value;
  }
  return out;
}

const TOKEN_RE =
  /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<[?!][^>]*>?|<\/\s*([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)|</g;

/**
 * Chuỗi SVG (nội dung bên trong một nhóm, có thể kèm thẻ <svg>/<g> bọc ngoài) → danh sách node an toàn.
 * Trả [] nếu không còn gì vẽ được.
 */
export function sanitizeSvg(input: string): SvgNode[] {
  const root: SvgNode = { tag: "#root", attrs: {}, children: [] };
  const stack: SvgNode[] = [root];
  let skipDepth = 0; // >0: đang ở trong thẻ bị loại
  let count = 0;

  for (const m of input.matchAll(TOKEN_RE)) {
    const [whole, close, open, rawAttrs, selfClose, text] = m;
    if (close !== undefined) {
      const tag = close.toLowerCase();
      if (skipDepth > 0) {
        skipDepth--;
        continue;
      }
      if (tag === "svg") continue;
      // đóng tới thẻ khớp gần nhất (bỏ qua thẻ đóng lạc)
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    if (open !== undefined) {
      const tag = open.toLowerCase();
      const isSelf = selfClose === "/";
      if (skipDepth > 0) {
        if (!isSelf) skipDepth++;
        continue;
      }
      if (tag === "svg") continue; // bỏ vỏ <svg>, giữ nội dung
      if (!TAGS.has(tag) || stack.length > MAX_DEPTH || count >= MAX_NODES) {
        if (!isSelf) skipDepth = 1;
        continue;
      }
      const node: SvgNode = { tag, attrs: parseAttrs(rawAttrs ?? "") };
      count++;
      const parent = stack[stack.length - 1];
      (parent.children ??= []).push(node);
      if (!isSelf) {
        node.children = [];
        stack.push(node);
      }
      continue;
    }
    if (text !== undefined && skipDepth === 0) {
      const parent = stack[stack.length - 1];
      if (!TEXT_TAGS.has(parent.tag)) continue;
      const t = decode(text).replace(/\s+/g, " ");
      if (t.trim()) (parent.children ??= []).push({ tag: "#text", attrs: {}, text: t.slice(0, 80) });
      continue;
    }
    void whole; // comment / CDATA / doctype / "<" lẻ → bỏ
  }
  return prune(root.children ?? []);
}

/** Bỏ thuộc tính children rỗng và nhóm rỗng. */
function prune(nodes: SvgNode[]): SvgNode[] {
  const out: SvgNode[] = [];
  for (const n of nodes) {
    if (n.tag === "#text") {
      out.push(n);
      continue;
    }
    const kids = n.children ? prune(n.children) : [];
    if ((n.tag === "g" || TEXT_TAGS.has(n.tag)) && kids.length === 0) continue;
    const need = REQUIRED[n.tag];
    if (need && !n.attrs[need]) continue; // path không d / polygon không points → không vẽ được gì
    const copy: SvgNode = { tag: n.tag, attrs: n.attrs };
    if (kids.length) copy.children = kids;
    out.push(copy);
  }
  return out;
}

/** kebab-case → camelCase cho prop React (stroke-width → strokeWidth). */
export function reactAttrName(name: string): string {
  return name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}
