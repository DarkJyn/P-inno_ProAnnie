import { z } from "zod";
import { motion, useReducedMotion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { C, Panel, num, str, useEnter } from "./shared";

function slicePath(i: number, n: number, r = 46) {
  if (n === 1) return `M50 ${50 - r}A${r} ${r} 0 1 1 49.99 ${50 - r}Z`;
  const a0 = ((i / n) * 360 - 90) * (Math.PI / 180);
  const a1 = (((i + 1) / n) * 360 - 90) * (Math.PI / 180);
  const large = 360 / n > 180 ? 1 : 0;
  const x0 = 50 + r * Math.cos(a0);
  const y0 = 50 + r * Math.sin(a0);
  const x1 = 50 + r * Math.cos(a1);
  const y1 = 50 + r * Math.sin(a1);
  return `M50 50L${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z`;
}

export const FractionBar = defineComponent({
  name: "FractionBar",
  description:
    'A whole split into equal parts with some parts colored: a half, a third, a quarter. shape "bar" (chocolate bar) or "circle" (cake). Shows the fraction shaded/parts.',
  props: z.object({
    parts: z.number().describe("Equal parts in the whole (2-10)"),
    shaded: z.number().describe("How many parts are colored"),
    shape: z.enum(["bar", "circle"]).optional(),
    label: z.string().optional().describe('Short caption, e.g. "Một nửa"'),
    look: z
      .enum(["plain", "pizza", "chocolate"])
      .optional()
      .describe('Food look: "pizza" (circle) or "chocolate" (bar); colored parts are the food, the rest is empty. Default "plain"'),
  }),
  component: ({ props }) => {
    const reduce = useReducedMotion();
    const enter = useEnter(0);
    const parts = Math.round(num(props.parts, 2, 1, 12));
    const shaded = Math.round(num(props.shaded, 1, 0, parts));
    const circle = props.shape === "circle";
    const food = props.look === "pizza" || props.look === "chocolate";
    const fill = (i: number) => (i < shaded ? (food ? (circle ? "var(--ek-ill-sun, #FFD43B)" : "var(--ek-ill-brown, #C98B5A)") : C.primary) : C.surface);
    const midAngle = (i: number) => (((i + 0.5) / parts) * 360 - 90) * (Math.PI / 180);
    return (
      <Panel kind="fraction" label={str(props.label)}>
        <motion.div {...enter} style={{ width: "100%", maxWidth: circle ? 280 : 620 }}>
          {circle ? (
            <svg viewBox="-2 -2 104 104" width="100%" role="img" aria-label={`${shaded}/${parts}`}>
              {food && <circle cx={50} cy={50} r={50} fill="var(--ek-color-bg-sunk, #FFF1D6)" stroke={C.ink} strokeWidth={1.5} opacity={0.9} />}
              {Array.from({ length: parts }, (_, i) => {
                const on = i < shaded;
                const a = midAngle(i);
                return (
                  <motion.g
                    key={i}
                    initial={reduce ? false : { opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.15 + i * 0.08 }}
                    style={{ transformOrigin: "50px 50px" }}
                  >
                    <path
                      data-shaded={on ? "true" : "false"}
                      d={slicePath(i, parts, food ? 44 : 46)}
                      fill={fill(i)}
                      stroke={C.ink}
                      strokeWidth={food && !on ? 1.6 : 2.2}
                      strokeDasharray={food && !on ? "3 3" : undefined}
                      strokeLinejoin="round"
                    />
                    {food && on && (
                      <>
                        <path
                          d={slicePath(i, parts, 44).replace(/^M50 50L/, "M").replace(/Z$/, "")}
                          fill="none"
                          stroke="var(--ek-ill-brown, #C98B5A)"
                          strokeWidth={5}
                          strokeLinecap="round"
                        />
                        <circle cx={50 + 26 * Math.cos(a)} cy={50 + 26 * Math.sin(a)} r={parts > 6 ? 3.5 : 5} fill="var(--ek-ill-red, #FF6B6B)" stroke={C.ink} strokeWidth={1.4} />
                        {parts <= 6 && (
                          <circle cx={50 + 14 * Math.cos(a + 0.25)} cy={50 + 14 * Math.sin(a + 0.25)} r={3} fill="var(--ek-ill-red, #FF6B6B)" stroke={C.ink} strokeWidth={1.2} />
                        )}
                      </>
                    )}
                  </motion.g>
                );
              })}
            </svg>
          ) : (
            <div role="img" aria-label={`${shaded}/${parts}`} style={{ display: "flex", width: "100%", height: 96, gap: 0 }}>
              {Array.from({ length: parts }, (_, i) => (
                <motion.div
                  key={i}
                  data-shaded={i < shaded ? "true" : "false"}
                  initial={reduce ? false : { scaleY: 0.2, opacity: 0 }}
                  animate={{ scaleY: 1, opacity: 1 }}
                  transition={{ delay: 0.1 + i * 0.08, type: "spring", stiffness: 400, damping: 22 }}
                  style={{
                    flex: 1,
                    background: fill(i),
                    border: `3px ${food && i >= shaded ? "dashed" : "solid"} ${C.ink}`,
                    boxShadow: food && i < shaded ? "inset 6px 6px 0 rgb(255 255 255 / .25), inset -6px -6px 0 rgb(31 42 68 / .18)" : undefined,
                    marginLeft: i === 0 ? 0 : -3,
                    borderRadius: i === 0 ? "18px 0 0 18px" : i === parts - 1 ? "0 18px 18px 0" : 0,
                  }}
                />
              ))}
            </div>
          )}
        </motion.div>
        <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", lineHeight: 1 }} aria-hidden="true">
          <span className="ek-big-num" style={{ color: C.primary }}>{shaded}</span>
          <span style={{ width: 48, height: 5, background: C.ink, borderRadius: 4, margin: "4px 0" }} />
          <span className="ek-big-num">{parts}</span>
        </div>
      </Panel>
    );
  },
});
