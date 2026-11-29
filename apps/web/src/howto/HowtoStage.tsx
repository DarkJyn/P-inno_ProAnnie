"use client";
/**
 * Sân khấu SVG của /howto, điều khiển bằng (bước k, tiến độ chuyển cảnh t ∈ [0,1]) như một đoạn video tua được.
 *  - Lắp ráp: bộ phận mới trượt vào theo `enter` đúng theo t.
 *  - Biến đổi (gấp giấy): trạng thái cũ BIẾN HÌNH liên tục thành trạng thái mới (morph theo điểm lấy mẫu).
 *  - Sau khi chuyển cảnh xong: new/focus phát sáng + nhãn, done mờ bớt, ghost là bóng chỗ sắp lắp.
 * Một SVG ẩn vẽ sẵn mọi bộ phận để đo hình học thật (điểm cho morph, khung bao cho nhãn và bóng đổ).
 * `step = null` → pha "Thành phẩm".
 */
import { createElement, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { easeInOut, easeOutBack, morphShapes, ringToPath, RING_POINTS, type Pt, type Shape } from "./morph";
import { INK } from "./palette";
import { reactAttrName } from "./sanitize";
import { HOWTO_VIEWBOX, morphPairs, partStates, visibleAt, type EnterKind, type HowtoGuide, type PartState, type SvgNode } from "./schema";

function renderNodes(nodes: SvgNode[] | undefined, prefix: string): ReactNode[] {
  return (nodes ?? []).map((n, i) => {
    if (n.tag === "#text") return n.text ?? "";
    const props: Record<string, string> = { key: `${prefix}${i}` };
    for (const [k, v] of Object.entries(n.attrs)) props[reactAttrName(k)] = v;
    return createElement(n.tag, props, ...renderNodes(n.children, `${prefix}${i}.`));
  });
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Geometry {
  shapes: Record<string, Shape[]>;
  boxes: Record<string, Box>;
}

const GEOM_TAGS = "path,circle,ellipse,rect,line,polyline,polygon";
const CLOSED_TAGS = new Set(["circle", "ellipse", "rect", "polygon"]);

/** Đo hình học từ SVG ẩn. Trình duyệt không hỗ trợ (jsdom) → null, sân khấu tự chuyển sang hoà mờ. */
function measure(svg: SVGSVGElement): Geometry | null {
  const shapes: Record<string, Shape[]> = {};
  const boxes: Record<string, Box> = {};
  const groups = svg.querySelectorAll<SVGGElement>("[data-measure]");
  for (const g of groups) {
    const id = g.dataset.measure!;
    try {
      const b = g.getBBox();
      if (b.width + b.height > 0) boxes[id] = { x: b.x, y: b.y, w: b.width, h: b.height };
    } catch {
      return null;
    }
    const list: Shape[] = [];
    for (const el of g.querySelectorAll<SVGGeometryElement>(GEOM_TAGS)) {
      if (typeof el.getTotalLength !== "function" || typeof el.getCTM !== "function") return null;
      const len = el.getTotalLength();
      const m = el.getCTM();
      const cs = getComputedStyle(el);
      const tag = el.tagName.toLowerCase();
      const fill = cs.fill && cs.fill !== "none" ? cs.fill : "none";
      const ring: Pt[] = [];
      for (let i = 0; i < RING_POINTS; i++) {
        const p = el.getPointAtLength(len * (i / RING_POINTS));
        const q = m ? new DOMPoint(p.x, p.y).matrixTransform(m) : p;
        ring.push([q.x, q.y]);
      }
      list.push({
        ring,
        closed: CLOSED_TAGS.has(tag) || (tag === "path" && (/z\s*$/i.test(el.getAttribute("d") ?? "") || fill !== "none")),
        fill,
        stroke: cs.stroke && cs.stroke !== "none" ? cs.stroke : "none",
        strokeWidth: parseFloat(cs.strokeWidth) || 0,
        opacity: (parseFloat(cs.opacity) || 1) * (parseFloat(cs.fillOpacity) || 1),
      });
    }
    shapes[id] = list;
  }
  return { shapes, boxes };
}

function MorphGroup({ shapes }: { shapes: Shape[] }) {
  return (
    <>
      {shapes.map((s, i) => (
        <path
          key={i}
          d={ringToPath(s.ring, s.closed)}
          fill={s.closed ? s.fill : "none"}
          stroke={s.stroke}
          strokeWidth={s.strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity={s.opacity}
        />
      ))}
    </>
  );
}

const ENTER_FROM: Record<EnterKind, { dx: number; dy: number; rot: number; scale: number }> = {
  left: { dx: -190, dy: 0, rot: -30, scale: 1 },
  right: { dx: 190, dy: 0, rot: 30, scale: 1 },
  top: { dx: 0, dy: -150, rot: 0, scale: 1 },
  bottom: { dx: 0, dy: 150, rot: 0, scale: 1 },
  pop: { dx: 0, dy: 0, rot: -12, scale: 0.3 },
  fade: { dx: 0, dy: 0, rot: 0, scale: 1 },
};

function enterStyle(kind: EnterKind, t: number): CSSProperties {
  const e = easeOutBack(Math.min(1, Math.max(0, t)));
  const k = 1 - e;
  const from = ENTER_FROM[kind];
  const scale = 1 - (1 - from.scale) * k;
  return {
    transform: `translate(${(from.dx * k).toFixed(1)}px, ${(from.dy * k).toFixed(1)}px) rotate(${(from.rot * k).toFixed(1)}deg) scale(${scale.toFixed(3)})`,
    opacity: Math.min(1, t * 2.2),
  };
}

function Callout({ box, label }: { box: Box; label: string }) {
  const w = Math.min(220, 20 + label.length * 7.6);
  const cx = Math.min(Math.max(box.x + box.w / 2, w / 2 + 6), HOWTO_VIEWBOX.w - w / 2 - 6);
  const above = box.y > 44;
  const y = above ? box.y - 34 : Math.min(box.y + box.h + 8, HOWTO_VIEWBOX.h - 30);
  return (
    <g className="ht-callout" pointerEvents="none">
      <rect x={cx - w / 2} y={y} width={w} height={26} rx={13} />
      <text x={cx} y={y + 17.5} textAnchor="middle">
        {label}
      </text>
    </g>
  );
}

export interface HowtoStageProps {
  guide: HowtoGuide;
  /** null = pha thành phẩm. */
  step: number | null;
  /** Tiến độ chuyển cảnh vào bước `step` (0 = còn ở trạng thái bước trước, 1 = xong). */
  t?: number;
  hoverPart?: string | null;
  onHoverPart?: (id: string | null) => void;
}

export function HowtoStage({ guide, step, t = 1, hoverPart, onHoverPart }: HowtoStageProps) {
  const measurer = useRef<SVGSVGElement>(null);
  const [geo, setGeo] = useState<Geometry | null>(null);
  useLayoutEffect(() => {
    setGeo(measurer.current ? measure(measurer.current) : null);
  }, [guide]);

  const intro = step === null;
  const k = step ?? -1;
  const settled = intro || t >= 1;
  const te = easeInOut(Math.min(1, Math.max(0, t)));
  const finalSet = useMemo(() => visibleAt(guide, guide.steps.length - 1), [guide]);
  const states: Map<string, PartState> = intro
    ? new Map(guide.parts.map((p) => [p.id, finalSet.has(p.id) ? "done" : "gone"] as const))
    : partStates(guide, k);
  const prev = intro ? new Set<string>() : visibleAt(guide, k - 1);
  const pairs = intro || settled ? [] : morphPairs(guide, k);
  const morphFrom = new Map(pairs.map(([a, b]) => [a, b]));
  const morphTo = new Map(pairs.map(([a, b]) => [b, a]));

  // bóng đổ: khung bao của thành phẩm
  const shadow = useMemo(() => {
    const bs = [...finalSet].map((id) => geo?.boxes[id]).filter((b): b is Box => !!b);
    if (!bs.length) return null;
    const x0 = Math.min(...bs.map((b) => b.x));
    const x1 = Math.max(...bs.map((b) => b.x + b.w));
    const y1 = Math.max(...bs.map((b) => b.y + b.h));
    return { cx: (x0 + x1) / 2, cy: Math.min(y1 + 4, HOWTO_VIEWBOX.h - 8), rx: Math.max(30, (x1 - x0) * 0.46) };
  }, [geo, finalSet]);

  const byId = new Map(guide.parts.map((p) => [p.id, p]));
  const out: ReactNode[] = [];
  for (const p of guide.parts) {
    if (morphFrom.has(p.id)) continue; // vẽ trong nhóm biến hình của bộ phận đích
    const s = states.get(p.id) ?? "gone";
    const common = {
      "data-part": p.id,
      onPointerEnter: () => onHoverPart?.(p.id),
      onPointerLeave: () => onHoverPart?.(null),
    };
    const from = morphTo.get(p.id);
    if (from) {
      const a = geo?.shapes[from];
      const b = geo?.shapes[p.id];
      if (a && b) {
        out.push(
          <g key={`m-${p.id}`} className="ht-part ht-morph" data-state="morph" {...common}>
            <MorphGroup shapes={morphShapes(a, b, te)} />
          </g>,
        );
      } else {
        // không đo được hình học → hoà mờ
        const old = byId.get(from)!;
        out.push(
          <g key={`x-${from}`} className="ht-part" data-state="leaving" style={{ opacity: 1 - te }}>
            {renderNodes(old.nodes, `${from}:`)}
          </g>,
          <g key={`x-${p.id}`} className="ht-part" data-state="new" style={{ opacity: te }} {...common}>
            {renderNodes(p.nodes, `${p.id}:`)}
          </g>,
        );
      }
      continue;
    }
    if (s === "gone") {
      if (!settled && prev.has(p.id)) {
        out.push(
          <g key={p.id} className="ht-part" data-state="leaving" style={{ opacity: 1 - te }}>
            {renderNodes(p.nodes, `${p.id}:`)}
          </g>,
        );
      }
      continue;
    }
    const entering = s === "new" && !settled;
    out.push(
      <g key={p.id} className={`ht-part ht-${s}${hoverPart === p.id ? " is-hover" : ""}`} data-state={s} {...common}>
        <title>{p.label}</title>
        <g className="ht-move" style={entering ? enterStyle(p.enter, t) : undefined}>
          {renderNodes(p.nodes, `${p.id}:`)}
        </g>
      </g>,
    );
  }

  const labelled = settled && !intro ? guide.parts.filter((p) => ["new", "focus"].includes(states.get(p.id) ?? "")) : [];
  const hoverLabel = hoverPart && !labelled.some((p) => p.id === hoverPart) ? byId.get(hoverPart) : undefined;

  return (
    <>
      <svg
        className={`ht-stage${intro ? " is-intro" : ""}${settled ? " is-settled" : ""}`}
        viewBox={`0 0 ${HOWTO_VIEWBOX.w} ${HOWTO_VIEWBOX.h}`}
        role="img"
        aria-label={intro ? `Thành phẩm: ${guide.title}` : `Bước ${k + 1}: ${guide.steps[k]?.title ?? ""}`}
      >
        {shadow && <ellipse className="ht-shadow" cx={shadow.cx} cy={shadow.cy} rx={shadow.rx} ry={9} fill={INK} />}
        {out}
        {labelled.map((p) => (geo?.boxes[p.id] ? <Callout key={`c-${p.id}-${k}`} box={geo.boxes[p.id]} label={p.label} /> : null))}
        {hoverLabel && geo?.boxes[hoverLabel.id] ? <Callout box={geo.boxes[hoverLabel.id]} label={hoverLabel.label} /> : null}
      </svg>
      {/* SVG ẩn để đo: cùng hệ toạ độ, không tương tác, không đọc bởi trình đọc màn hình */}
      <svg
        ref={measurer}
        aria-hidden="true"
        width={HOWTO_VIEWBOX.w}
        height={HOWTO_VIEWBOX.h}
        viewBox={`0 0 ${HOWTO_VIEWBOX.w} ${HOWTO_VIEWBOX.h}`}
        style={{ position: "absolute", left: -10000, top: 0, visibility: "hidden", pointerEvents: "none" }}
      >
        {guide.parts.map((p) => (
          <g key={p.id} data-measure={p.id}>
            {renderNodes(p.nodes, `m-${p.id}:`)}
          </g>
        ))}
      </svg>
    </>
  );
}
