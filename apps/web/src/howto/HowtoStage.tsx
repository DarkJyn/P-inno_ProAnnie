"use client";
/**
 * Sân khấu SVG của /howto. Mỗi bộ phận là một nhóm có trạng thái:
 *  new   → vừa thêm ở bước này: bay vào theo `enter` rồi phát sáng
 *  focus → đang thao tác: phát sáng
 *  done  → đã xong: mờ bớt cho bước hiện tại nổi lên
 *  ghost → sẽ lắp sau: bóng rất mờ ở đúng chỗ
 * `step = null` → pha "Thành phẩm": vẽ toàn bộ hình cuối, không mờ.
 */
import { createElement, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { reactAttrName } from "./sanitize";
import { HOWTO_VIEWBOX, partStates, visibleAt, type HowtoGuide, type PartState, type SvgNode } from "./schema";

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

/**
 * Khung bao của từng bộ phận để đặt nhãn nổi (getBBox; jsdom không có → không vẽ nhãn).
 * Hình học không đổi nên đo một lần rồi nhớ; bộ phận đang bay vào được đo sau khi đáp (~0,8 s).
 */
function useBoxes(guide: HowtoGuide, step: number | null) {
  const refs = useRef(new Map<string, SVGGElement>());
  const cache = useRef(new Map<string, Box>());
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  useLayoutEffect(() => {
    cache.current.clear();
  }, [guide]);
  useLayoutEffect(() => {
    const measure = (all: boolean) => {
      let changed = false;
      for (const [id, el] of refs.current) {
        if (cache.current.has(id) || (!all && el.dataset.state === "new")) continue;
        try {
          const b = el.getBBox?.();
          if (b && b.width + b.height > 0) {
            cache.current.set(id, { x: b.x, y: b.y, w: b.width, h: b.height });
            changed = true;
          }
        } catch {
          /* chưa gắn vào DOM */
        }
      }
      if (changed) setBoxes(Object.fromEntries(cache.current));
    };
    measure(false);
    const t = setTimeout(() => measure(true), 800);
    return () => clearTimeout(t);
  }, [guide, step]);
  return { refs, boxes };
}

function Callout({ box, label }: { box: Box; label: string }) {
  const w = Math.min(190, 18 + label.length * 8.2);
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
  hoverPart?: string | null;
  onHoverPart?: (id: string | null) => void;
}

export function HowtoStage({ guide, step, hoverPart, onHoverPart }: HowtoStageProps) {
  const intro = step === null;
  const states: Map<string, PartState> = intro
    ? new Map(guide.parts.map((p) => [p.id, visibleAt(guide, guide.steps.length - 1).has(p.id) ? "done" : "gone"] as const))
    : partStates(guide, step);
  const { refs, boxes } = useBoxes(guide, step);

  const labelled = guide.parts.filter((p) => {
    const s = states.get(p.id);
    return !intro && (s === "new" || s === "focus");
  });
  const hoverLabel = hoverPart && !labelled.some((p) => p.id === hoverPart) ? guide.parts.find((p) => p.id === hoverPart) : undefined;

  return (
    <svg
      className={`ht-stage${intro ? " is-intro" : ""}`}
      viewBox={`0 0 ${HOWTO_VIEWBOX.w} ${HOWTO_VIEWBOX.h}`}
      role="img"
      aria-label={intro ? `Thành phẩm: ${guide.title}` : `Bước ${step + 1}: ${guide.steps[step]?.title ?? ""}`}
    >
      {guide.parts.map((p) => {
        const s = states.get(p.id) ?? "gone";
        if (s === "gone") return null;
        // đổi key khi bộ phận "mới" để hiệu ứng bay vào chạy lại mỗi lần tới bước đó
        const key = s === "new" ? `${p.id}@${step}` : p.id;
        return (
          <g
            key={key}
            ref={(el) => {
              if (el) refs.current.set(p.id, el);
              else refs.current.delete(p.id);
            }}
            className={`ht-part ht-${s} ht-enter-${p.enter}${hoverPart === p.id ? " is-hover" : ""}`}
            data-part={p.id}
            data-state={s}
            onPointerEnter={() => onHoverPart?.(p.id)}
            onPointerLeave={() => onHoverPart?.(null)}
          >
            <title>{p.label}</title>
            <g className="ht-move">{renderNodes(p.nodes, `${p.id}:`)}</g>
          </g>
        );
      })}
      {labelled.map((p) => (boxes[p.id] ? <Callout key={`c-${p.id}-${step}`} box={boxes[p.id]} label={p.label} /> : null))}
      {hoverLabel && boxes[hoverLabel.id] ? <Callout box={boxes[hoverLabel.id]} label={hoverLabel.label} /> : null}
    </svg>
  );
}
