import { z } from "zod";
import { motion, useReducedMotion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { useFocusStep } from "../focus";
import { PictureGlyph } from "../pictures";
import { C, Panel, num, str, useEnter } from "./shared";

const X0 = 50;
const X1 = 950;

export const NumberLine = defineComponent({
  name: "NumberLine",
  description:
    "A number line with a frog that hops from `from` by `jump` (positive = add, negative = subtract), one hop per unit (hops of 10 when jump is a multiple of 10 above 10). Each hop is a step for focus_step. Use for addition/subtraction and number order.",
  props: z.object({
    start: z.number().describe("First number on the line, e.g. 0"),
    end: z.number().describe("Last number on the line, e.g. 10 (max 100 numbers)"),
    from: z.number().optional().describe("Where the frog starts"),
    jump: z.number().optional().describe("Signed jump, e.g. 3 for +3, -2 for -2"),
    label: z.string().optional().describe("Short heading, e.g. \"5 + 3\""),
    hopper: z.string().optional().describe('Picture key of the hopper (default "frog")'),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const reduce = useReducedMotion();
    const enter = useEnter(0);
    let start = Math.round(num(props.start, 0, -100, 1000));
    let end = Math.round(num(props.end, start + 10, -100, 1000));
    if (end < start) [start, end] = [end, start];
    if (end === start) end = start + 1;
    if (end - start > 100) end = start + 100;
    const range = end - start;
    const tick = range <= 20 ? 1 : range <= 50 ? 5 : 10;
    const from = Math.round(num(props.from, start, start, end));
    const jumpRaw = Math.round(num(props.jump, 0, -100, 100));
    const sign = jumpRaw < 0 ? -1 : 1;
    const abs = Math.abs(jumpRaw);
    const unit = abs > 10 && abs % 10 === 0 ? 10 : abs > 10 ? abs : 1;
    const hops = abs === 0 ? 0 : Math.round(abs / unit);
    const xOf = (v: number) => X0 + ((Math.min(end, Math.max(start, v)) - start) / range) * (X1 - X0);
    const pct = (v: number) => (xOf(v) / 1000) * 100;

    const hopTo = (k: number) => from + sign * unit * k;
    const target = focus != null && focus <= hops ? hopTo(focus) : hopTo(hops);
    const playAll = focus == null && hops > 0 && !reduce;

    // Khung hình chuyển động cho ếch: nhảy lần lượt từng bước khi xuất hiện.
    const lefts: string[] = [];
    const ys: number[] = [];
    if (playAll) {
      for (let k = 0; k < hops; k++) {
        const a = pct(hopTo(k));
        const b = pct(hopTo(k + 1));
        if (k === 0) {
          lefts.push(`${a}%`);
          ys.push(0);
        }
        lefts.push(`${(a + b) / 2}%`, `${b}%`);
        ys.push(-46, 0);
      }
    }

    // Khoảng ≤ 20: vạch cho từng số. Rộng hơn: chỉ vạch chính (≤ ~11) + vị trí xuất phát/đích → không rối, không quá nhiều SVG.
    const ticks: number[] = [];
    for (let v = start; v <= end; v++) {
      if (range <= 20 || (v - start) % tick === 0 || v === end || v === from || v === target) ticks.push(v);
    }

    return (
      <Panel kind="number_line" label={str(props.label)}>
        <motion.div {...enter} style={{ position: "relative", width: "100%", maxWidth: 900 }}>
          <svg viewBox="0 0 1000 200" width="100%" role="img" aria-label={`${from} ${sign < 0 ? "-" : "+"} ${abs} = ${hopTo(hops)}`}>
            {/* các cung nhảy */}
            {Array.from({ length: hops }, (_, k) => {
              const a = xOf(hopTo(k));
              const b = xOf(hopTo(k + 1));
              const active = focus === k + 1;
              const passed = focus == null || focus > k;
              return (
                <path
                  key={k}
                  data-step={k + 1}
                  data-state={active ? "active" : passed ? "normal" : "dim"}
                  d={`M${a} 120 Q${(a + b) / 2} ${120 - Math.min(90, 30 + Math.abs(b - a) * 0.6)} ${b} 120`}
                  fill="none"
                  stroke={active ? C.primary : C.accentStrong}
                  strokeWidth={active ? 7 : 5}
                  strokeDasharray={passed ? undefined : "8 8"}
                  opacity={passed ? 1 : 0.4}
                  strokeLinecap="round"
                />
              );
            })}
            <line x1={X0 - 20} y1={130} x2={X1 + 20} y2={130} stroke={C.ink} strokeWidth={6} strokeLinecap="round" />
            {ticks.map((v) => {
              const major = (v - start) % tick === 0 || v === end;
              const hit = v === from || v === target;
              return (
                <g key={v} data-ek-tick={v}>
                  <line x1={xOf(v)} y1={major ? 116 : 122} x2={xOf(v)} y2={major ? 144 : 138} stroke={C.ink} strokeWidth={major ? 5 : 3} />
                  {major || hit ? (
                    <text
                      x={xOf(v)}
                      y={180}
                      textAnchor="middle"
                      fontSize={range <= 10 ? 38 : range <= 20 ? 30 : 26}
                      fontWeight={hit ? 800 : 600}
                      fill={v === target ? C.primary : C.ink}
                      fontFamily="var(--ek-font-display, inherit)"
                    >
                      {v}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
          <motion.div
            data-ek-hopper=""
            aria-hidden="true"
            initial={false}
            animate={playAll ? { left: lefts, y: ys } : { left: `${pct(target)}%`, y: reduce ? 0 : [0, -40, 0] }}
            transition={playAll ? { duration: 0.55 * hops, delay: 0.5, ease: "easeInOut" } : { duration: 0.5, ease: "easeOut" }}
            style={{ position: "absolute", top: "calc(60% - 56px)", left: `${pct(playAll ? from : target)}%`, marginLeft: -28 }}
          >
            <PictureGlyph name={str(props.hopper, "frog")} size={56} />
          </motion.div>
        </motion.div>
      </Panel>
    );
  },
});
