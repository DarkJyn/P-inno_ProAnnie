import { useState, type ReactElement } from "react";
import { z } from "zod";
import { motion, useReducedMotion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { Label, Panel, arr, cat, num, str, useEnter } from "./shared";

export const SHAPES = [
  "circle", "square", "triangle", "rectangle", "oval", "diamond", "star", "heart",
  "cube", "box", "sphere", "cylinder", "cone",
] as const;
type Shape = (typeof SHAPES)[number];

const STROKE = { stroke: "var(--ek-color-ink, #1F2A44)", strokeWidth: 3, strokeLinejoin: "round" as const };

function shapeSvg(shape: Shape, fill: string): ReactElement {
  const shade = `color-mix(in srgb, ${fill} 70%, #000)`;
  const light = `color-mix(in srgb, ${fill} 60%, #fff)`;
  switch (shape) {
    case "circle": return <circle cx="50" cy="50" r="40" fill={fill} {...STROKE} />;
    case "square": return <rect x="12" y="12" width="76" height="76" rx="4" fill={fill} {...STROKE} />;
    case "triangle": return <path d="M50 10L92 88H8z" fill={fill} {...STROKE} />;
    case "rectangle": return <rect x="4" y="26" width="92" height="48" rx="4" fill={fill} {...STROKE} />;
    case "oval": return <ellipse cx="50" cy="50" rx="44" ry="28" fill={fill} {...STROKE} />;
    case "diamond": return <path d="M50 6L88 50L50 94L12 50z" fill={fill} {...STROKE} />;
    case "star": return <path d="M50 6l12.4 27.6 30 3.2-22.5 20.2 6.4 29.6L50 71.4 23.7 86.6l6.4-29.6L7.6 36.8l30-3.2z" fill={fill} {...STROKE} />;
    case "heart": return <path d="M50 88C20 66 6 50 6 32 6 18 17 8 30 8c9 0 16 5 20 12 4-7 11-12 20-12 13 0 24 10 24 24 0 18-14 34-44 56z" fill={fill} {...STROKE} />;
    case "cube":
      return (
        <g {...STROKE}>
          <path d="M14 34L36 14H88L66 34z" fill={light} />
          <path d="M66 34L88 14V66L66 86z" fill={shade} />
          <rect x="14" y="34" width="52" height="52" fill={fill} />
        </g>
      );
    case "box":
      return (
        <g {...STROKE}>
          <path d="M6 42L26 24H94L74 42z" fill={light} />
          <path d="M74 42L94 24V64L74 82z" fill={shade} />
          <rect x="6" y="42" width="68" height="40" fill={fill} />
        </g>
      );
    case "sphere":
      return (
        <g>
          <circle cx="50" cy="50" r="40" fill={fill} {...STROKE} />
          <ellipse cx="50" cy="50" rx="40" ry="12" fill="none" stroke={shade} strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="36" cy="34" r="9" fill="#fff" opacity=".55" />
        </g>
      );
    case "cylinder":
      return (
        <g {...STROKE}>
          <path d="M18 22V78A32 10 0 0 0 82 78V22" fill={fill} />
          <ellipse cx="50" cy="22" rx="32" ry="10" fill={light} />
        </g>
      );
    case "cone":
      return (
        <g {...STROKE}>
          <path d="M50 8L84 78A34 10 0 0 1 16 78z" fill={fill} />
          <path d="M16 78A34 10 0 0 0 84 78" fill="none" />
        </g>
      );
  }
}

const shapeItem = z.object({
  shape: z.string().describe(`One of: ${SHAPES.join(", ")}`),
  label: z.string().optional().describe('Vietnamese name, e.g. "Hình tròn"'),
  color: z.number().optional().describe("Color 1-8"),
  picture: z.string().optional().describe('Real object with this shape, e.g. "ball" for sphere'),
});
type ShapeItem = z.infer<typeof shapeItem>;

function ShapeTile({ item, index, selected, onTap }: { item: ShapeItem; index: number; selected: boolean; onTap: () => void }) {
  const enter = useEnter(index);
  const reduce = useReducedMotion();
  const shape = (SHAPES as readonly string[]).includes(item.shape) ? (item.shape as Shape) : null;
  const label = str(item.label);
  return (
    <motion.button
      type="button"
      className="ek-tap"
      aria-pressed={selected}
      aria-label={label || shape || "?"}
      data-ek-shape={shape ?? "unknown"}
      onClick={onTap}
      {...enter}
      whileTap={reduce ? undefined : { scale: 0.92 }}
      style={{ flexDirection: "column", padding: 12, width: 132, minHeight: 132 }}
    >
      {selected && (
        <span className="ek-result-icon" aria-hidden="true">
          <PictureGlyph name="check" size={40} />
        </span>
      )}
      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
        {shape ? (
          <svg viewBox="0 0 100 100" width="76" height="76" aria-hidden="true">
            {shapeSvg(shape, cat(num(item.color, index + 1)))}
          </svg>
        ) : (
          <PictureGlyph name="?" size={76} />
        )}
        {item.picture ? <PictureGlyph name={item.picture} size={36} /> : null}
      </span>
      {label ? <Label size="sm">{label}</Label> : null}
    </motion.button>
  );
}

export const ShapeSet = defineComponent({
  name: "ShapeSet",
  description:
    "A set of flat shapes or 3D solids the child can tap to pick. Shapes: circle, square, triangle, rectangle, oval, diamond, star, heart, cube, box (cuboid), sphere, cylinder, cone. Optional real-object picture next to each shape.",
  props: z.object({
    shapes: z.array(shapeItem).describe("2-8 shapes: {shape, label, color, picture}"),
    title: z.string().optional(),
  }),
  component: ({ props }) => {
    const shapes = arr<ShapeItem>(props.shapes);
    const [sel, setSel] = useState<number[]>([]);
    return (
      <Panel kind="shapes" label={str(props.title)}>
        <div className="ek-row" style={{ gap: 16, paddingTop: 8 }}>
          {shapes.map((s, i) => (
            <ShapeTile
              key={i}
              item={s}
              index={i}
              selected={sel.includes(i)}
              onTap={() => setSel((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}
            />
          ))}
        </div>
      </Panel>
    );
  },
});
