import { z } from "zod";
import { motion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { C, Panel, arr, str, useEnter } from "./shared";

const numOrUnknown = z.union([z.number(), z.string()]);

function Bubble({ value, item, index, whole }: { value: unknown; item?: string; index: number; whole?: boolean }) {
  const enter = useEnter(index);
  const isNum = typeof value === "number" && Number.isFinite(value);
  const text = isNum ? String(value) : str(value, "?") || "?";
  const unknown = !isNum;
  const size = whole ? 132 : 112;
  return (
    <motion.div
      {...enter}
      data-ek-value={text}
      style={{
        width: size,
        minHeight: size,
        borderRadius: 999,
        background: unknown ? C.accent : whole ? C.secondary : C.surface,
        border: `5px solid ${unknown ? C.warning : whole ? C.secondary : "rgba(45,42,50,.16)"}`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        padding: 8,
        boxShadow: "0 4px 0 rgba(45,42,50,.10)",
      }}
    >
      <span className="ek-big-num">{text}</span>
      {isNum && item && (value as number) > 0 && (value as number) <= 10 ? (
        <span aria-hidden="true" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", maxWidth: 96, gap: 1 }}>
          {Array.from({ length: value as number }, (_, i) => (
            <PictureGlyph key={i} name={item} size={16} />
          ))}
        </span>
      ) : null}
    </motion.div>
  );
}

export const PartWhole = defineComponent({
  name: "PartWhole",
  description:
    'Part-part-whole diagram: the whole on top, its parts below joined by lines. Use for word problems and number bonds (5 = 3 + 2). Use "?" for the unknown the child should find.',
  props: z.object({
    whole: numOrUnknown.describe('The total, or "?"'),
    parts: z.array(numOrUnknown).describe('2-3 parts, e.g. [3, "?"]'),
    item: z.string().optional().describe("Picture key drawn as small dots inside each number"),
    label: z.string().optional().describe("Short heading, max 6 words"),
  }),
  component: ({ props }) => {
    const parts = arr<unknown>(props.parts);
    const n = Math.max(parts.length, 1);
    const item = props.item ? str(props.item) : undefined;
    return (
      <Panel kind="part_whole" label={str(props.label)}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", maxWidth: 520 }}>
          <Bubble value={props.whole} item={item} index={0} whole />
          <svg viewBox="0 0 100 30" preserveAspectRatio="none" width="100%" height="56" aria-hidden="true">
            {parts.map((_, i) => (
              <line
                key={i}
                x1={50}
                y1={0}
                x2={((i + 0.5) / n) * 100}
                y2={30}
                stroke={C.inkSoft}
                strokeWidth={4}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
              />
            ))}
          </svg>
          <div style={{ display: "flex", justifyContent: "space-around", width: "100%" }}>
            {parts.map((p, i) => (
              <Bubble key={i} value={p} item={item} index={i + 1} />
            ))}
          </div>
        </div>
      </Panel>
    );
  },
});
