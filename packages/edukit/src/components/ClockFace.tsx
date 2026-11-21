import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { z } from "zod";
import { motion, useReducedMotion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { C, Panel, num, str, useEnter } from "./shared";

/** Làm tròn toạ độ SVG: số float khác nhau giữa server/client (Math.sin) gây lệch hydrate. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/** "3 giờ", "3 giờ rưỡi", "3 giờ 15 phút". */
export function vietnameseTime(hour: number, minute: number): string {
  if (minute === 0) return `${hour} giờ`;
  if (minute === 30) return `${hour} giờ rưỡi`;
  return `${hour} giờ ${minute} phút`;
}

const norm12 = (h: number) => ((((Math.round(h) - 1) % 12) + 12) % 12) + 1;

export const ClockFace = defineComponent({
  name: "ClockFace",
  description:
    "An analog clock showing a time (o'clock and half past for 5-6 and grade 1; any 5 minutes for grade 2). interactive=true lets the child drag the minute hand.",
  props: z.object({
    hour: z.number().describe("1-12"),
    minute: z.number().optional().describe("0-55 in steps of 5; default 0"),
    label: z.string().optional().describe('e.g. "Bé đi ngủ"'),
    interactive: z.boolean().optional(),
    showTime: z.boolean().optional().describe('Show the time in words, e.g. "3 giờ" (default true)'),
  }),
  component: ({ props }) => {
    const reduce = useReducedMotion();
    const enter = useEnter(0);
    const pHour = norm12(num(props.hour, 12));
    const pMin = Math.round(num(props.minute, 0, 0, 59) / 5) * 5 % 60;
    const [t, setT] = useState({ h: pHour, m: pMin });
    useEffect(() => setT({ h: pHour, m: pMin }), [pHour, pMin]);
    const svgRef = useRef<SVGSVGElement>(null);
    const dragging = useRef(false);
    const interactive = props.interactive === true;

    const setMinute = (m: number) =>
      setT((prev) => {
        let h = prev.h;
        if (prev.m >= 45 && m < 15) h = norm12(h + 1);
        else if (prev.m < 15 && m >= 45) h = norm12(h - 1);
        return { h, m };
      });

    const fromPointer = (e: PointerEvent<SVGSVGElement>) => {
      const el = svgRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      setMinute((Math.round(((deg + 360) % 360) / 30) * 5) % 60);
    };

    const endDrag = () => {
      dragging.current = false;
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        setMinute((t.m + 5) % 60);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        setMinute((t.m + 55) % 60);
      }
    };

    const hourDeg = ((t.h % 12) + t.m / 60) * 30;
    const minDeg = t.m * 6;
    const spoken = vietnameseTime(t.h, t.m);
    const handStyle = (deg: number) => ({
      transform: `rotate(${deg}deg)`,
      transformBox: "view-box" as const,
      transformOrigin: "100px 100px",
      transition: reduce || dragging.current ? "none" : "transform var(--ek-motion-slow, 600ms) var(--ek-motion-ease-bounce, cubic-bezier(.34,1.56,.64,1))",
    });

    return (
      <Panel kind="clock" label={str(props.label)}>
        <motion.div {...enter} style={{ width: "100%", maxWidth: 320 }}>
          <svg
            ref={svgRef}
            viewBox="0 0 200 200"
            width="100%"
            role={interactive ? "slider" : "img"}
            aria-label={spoken}
            aria-valuetext={interactive ? spoken : undefined}
            aria-valuenow={interactive ? t.m : undefined}
            aria-valuemin={interactive ? 0 : undefined}
            aria-valuemax={interactive ? 55 : undefined}
            tabIndex={interactive ? 0 : undefined}
            onKeyDown={interactive ? onKey : undefined}
            onPointerDown={
              interactive
                ? (e) => {
                    dragging.current = true;
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      /* jsdom */
                    }
                    fromPointer(e);
                  }
                : undefined
            }
            onPointerMove={interactive ? (e) => dragging.current && fromPointer(e) : undefined}
            onPointerUp={interactive ? endDrag : undefined}
            onPointerCancel={interactive ? endDrag : undefined}
            onLostPointerCapture={interactive ? endDrag : undefined}
            style={{ touchAction: interactive ? "none" : undefined, cursor: interactive ? "grab" : undefined, display: "block" }}
          >
            <circle cx="100" cy="100" r="96" fill="var(--ek-ill-red-shade, #E03E4E)" stroke={C.ink} strokeWidth="3" />
            <circle cx="98" cy="98" r="92" fill="var(--ek-ill-red, #FF6B6B)" />
            <circle cx="100" cy="100" r="84" fill={C.surface} stroke={C.ink} strokeWidth="3" />
            {Array.from({ length: 60 }, (_, i) => {
              const a = (i * 6 * Math.PI) / 180;
              const big = i % 5 === 0;
              return big ? (
                <line
                  key={i}
                  x1={r2(100 + 72 * Math.sin(a))}
                  y1={r2(100 - 72 * Math.cos(a))}
                  x2={r2(100 + 78 * Math.sin(a))}
                  y2={r2(100 - 78 * Math.cos(a))}
                  stroke={C.ink}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
              ) : (
                <circle key={i} cx={r2(100 + 77 * Math.sin(a))} cy={r2(100 - 77 * Math.cos(a))} r={1.2} fill={C.inkSoft} />
              );
            })}
            {Array.from({ length: 12 }, (_, i) => {
              const n = i + 1;
              const a = (n * 30 * Math.PI) / 180;
              return (
                <text
                  key={n}
                  x={r2(100 + 58 * Math.sin(a))}
                  y={r2(100 - 58 * Math.cos(a) + (n % 3 === 0 ? 8.5 : 7))}
                  textAnchor="middle"
                  fontSize={n % 3 === 0 ? 25 : 19}
                  fontWeight={n === t.h ? 800 : 700}
                  fill={n === t.h ? C.primary : C.ink}
                  fontFamily="var(--ek-font-display, inherit)"
                >
                  {n}
                </text>
              );
            })}
            <g data-ek-hand="hour" style={handStyle(hourDeg)}>
              <line x1="100" y1="106" x2="100" y2="58" stroke={C.ink} strokeWidth="14" strokeLinecap="round" />
              <line x1="100" y1="106" x2="100" y2="58" stroke={C.primary} strokeWidth="8.5" strokeLinecap="round" />
            </g>
            <g data-ek-hand="minute" style={handStyle(minDeg)}>
              <line x1="100" y1="108" x2="100" y2="32" stroke={C.ink} strokeWidth="10" strokeLinecap="round" />
              <line x1="100" y1="108" x2="100" y2="32" stroke={C.accentStrong} strokeWidth="5" strokeLinecap="round" />
            </g>
            {interactive && <circle cx={r2(100 + 70 * Math.sin((minDeg * Math.PI) / 180))} cy={r2(100 - 70 * Math.cos((minDeg * Math.PI) / 180))} r="12" fill={C.accentStrong} opacity="0.3" />}
            <circle cx="100" cy="100" r="8" fill={C.secondary} stroke={C.ink} strokeWidth="3" />
          </svg>
        </motion.div>
        {props.showTime !== false && (
          <span className="ek-label ek-label-lg" data-ek-time="">
            {spoken}
          </span>
        )}
      </Panel>
    );
  },
});
