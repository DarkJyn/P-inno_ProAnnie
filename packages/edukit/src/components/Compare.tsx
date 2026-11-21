import { z } from "zod";
import { motion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { C, Label, Panel, cat, num, str, useEnter } from "./shared";

const compareItem = z.object({
  label: z.string().describe("Max 6 words"),
  picture: z.string().optional(),
  count: z.number().optional().describe("Draw the picture this many times (1-10)"),
  size: z.enum(["sm", "md", "lg"]).optional().describe("Draw bigger/smaller to compare size"),
  badge: z.string().optional().describe('Small picture key in the corner, e.g. "arrow-down" (sinks), "arrow-up" (floats), "check", "cross"'),
});
type CompareItem = z.infer<typeof compareItem>;

const SIZE = { sm: 48, md: 80, lg: 128 } as const;

function Side({ item, index, drop = 0 }: { item: CompareItem | undefined; index: number; drop?: number }) {
  const enter = useEnter(index);
  const count = Math.round(num(item?.count, 1, 1, 10));
  const base = SIZE[(item?.size as keyof typeof SIZE) ?? "md"] ?? SIZE.md;
  const size = count > 1 ? Math.min(base, count > 5 ? 40 : 56) : base;
  return (
    <motion.div
      {...enter}
      animate={{ ...(enter.animate as object), y: drop }}
      className="ek-card ek-tile"
      data-ek-side={index === 0 ? "left" : "right"}
      style={{ ["--ek-tile" as string]: index === 0 ? cat(6) : cat(2), flex: "1 1 220px", maxWidth: 360, minHeight: 200, justifyContent: "space-between", padding: 16 }}
    >
      {item?.badge ? (
        <span style={{ position: "absolute", top: -14, right: -14 }}>
          <PictureGlyph name={item.badge} size={44} />
        </span>
      ) : null}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "flex-end", gap: 4, flex: 1, minHeight: 130 }}>
        {Array.from({ length: count }, (_, i) => (
          <PictureGlyph key={i} name={item?.picture} size={size} />
        ))}
      </div>
      {count > 1 ? <span className="ek-big-num">{count}</span> : null}
      <Label size="md">{str(item?.label)}</Label>
    </motion.div>
  );
}

export const Compare = defineComponent({
  name: "Compare",
  description:
    'Two things side by side to compare: bigger/smaller, more/fewer, sinks/floats, living/non-living. sign ">" "<" "=" between counts, or "vs" for a plain comparison.',
  props: z.object({
    left: compareItem,
    right: compareItem,
    sign: z.enum([">", "<", "=", "vs"]).optional(),
    title: z.string().optional(),
  }),
  component: ({ props }) => {
    const sign = typeof props.sign === "string" ? props.sign : "vs";
    // cái cân: bên "nhiều hơn" chìm xuống (">" → trái chìm)
    const balance = sign === ">" || sign === "<" || sign === "=";
    const tilt = sign === ">" ? 1 : sign === "<" ? -1 : 0;
    const enter = useEnter(1);
    return (
      <Panel kind="compare" label={str(props.title)}>
        <div className="ek-row" style={{ gap: 16, alignItems: "stretch", width: "100%" }}>
          <Side item={props.left} index={0} drop={tilt * 10} />
          <motion.span
            {...enter}
            aria-label={sign}
            style={{
              alignSelf: "center",
              width: 72,
              height: 72,
              borderRadius: 999,
              background: sign === "vs" ? C.surface : C.accent,
              border: `4px solid ${sign === "vs" ? "rgba(45,42,50,.15)" : C.warning}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: sign === "vs" ? 24 : 44,
              color: C.ink,
            }}
          >
            {sign === "vs" ? "VS" : sign}
          </motion.span>
          <Side item={props.right} index={2} drop={-tilt * 10} />
        </div>
        {balance && (
          <svg viewBox="0 0 400 70" width="100%" style={{ maxWidth: 560, marginTop: -6 }} aria-hidden="true" data-ek-balance={sign}>
            <g style={{ transform: `rotate(${-tilt * 4}deg)`, transformOrigin: "200px 22px", transition: "transform var(--ek-motion-slow, 450ms) var(--ek-motion-ease-bounce, ease-out)" }}>
              <rect x="20" y="14" width="360" height="16" rx="8" fill="var(--ek-ill-brown, #C98B5A)" stroke={C.ink} strokeWidth={3} />
              <rect x="30" y="17" width="340" height="4" rx="2" fill={C.surface} opacity={0.35} />
            </g>
            <path d="M200 26L232 66H168Z" fill="var(--ek-ill-stone, #C1C8D4)" stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
            <circle cx="200" cy="22" r="7" fill={C.secondary} stroke={C.ink} strokeWidth={3} />
          </svg>
        )}
      </Panel>
    );
  },
});
