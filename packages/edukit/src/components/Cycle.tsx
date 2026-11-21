import { useId } from "react";
import { z } from "zod";
import { defineComponent } from "@openuidev/react-lang";
import { useReducedMotion } from "motion/react";
import { stepState, useFocusStep } from "../focus";
import { PictureGlyph } from "../pictures";
import { C, Panel, StepCard, arr, pictureItem, str, type PictureItem } from "./shared";

const R = 36; // bán kính vòng (% của khung vuông)

function polar(deg: number, r = R) {
  const rad = (deg * Math.PI) / 180;
  return { x: 50 + r * Math.cos(rad), y: 50 + r * Math.sin(rad) };
}

export const Cycle = defineComponent({
  name: "Cycle",
  description:
    "Steps arranged in a circle with arrows looping back to the start (water cycle, life cycle of frog/butterfly/chicken/plant, day and night). 3-6 steps in order; optional center picture.",
  props: z.object({
    steps: z.array(pictureItem).describe("3-6 steps in cycle order: {label, picture}"),
    center: z.string().optional().describe("Picture key shown in the middle"),
    title: z.string().optional(),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const reduce = useReducedMotion();
    const markerId = `ek-head-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const steps = arr<PictureItem>(props.steps);
    const n = Math.max(steps.length, 1);
    const gap = n <= 3 ? 30 : n === 4 ? 24 : 18; // độ hở quanh mỗi thẻ (độ)
    const small = n > 4;
    return (
      <Panel kind="cycle" label={str(props.title)}>
        <div style={{ position: "relative", width: "100%", maxWidth: 540, aspectRatio: "1 / 1" }}>
          <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ position: "absolute", inset: 0 }} aria-hidden="true">
            <defs>
              <marker id={markerId} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto-start-reverse">
                <path d="M0 0L10 5L0 10z" fill={C.inkSoft} />
              </marker>
            </defs>
            {steps.length > 1 &&
              steps.map((_, i) => {
                const p0 = polar(-90 + (i * 360) / n + gap);
                const p1 = polar(-90 + ((i + 1) * 360) / n - gap);
                const into = stepState(focus, (i + 1) % n, n) === "active";
                return (
                  <path
                    key={i}
                    data-arrow={i + 1}
                    className={reduce ? undefined : "ek-dash"}
                    d={`M${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A${R} ${R} 0 0 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`}
                    fill="none"
                    stroke={into ? C.primary : C.inkSoft}
                    strokeWidth={into ? 2.8 : 1.8}
                    strokeLinecap="round"
                    markerEnd={`url(#${markerId})`}
                    style={{ animationDelay: `${i * 0.35}s` }}
                  />
                );
              })}
          </svg>
          {props.center ? (
            <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)" }}>
              <PictureGlyph name={props.center} size={small ? 56 : 76} />
            </div>
          ) : null}
          {steps.map((s, i) => {
            const p = polar(-90 + (i * 360) / n);
            return (
              <div key={i} style={{ position: "absolute", left: `${p.x}%`, top: `${p.y}%`, transform: "translate(-50%,-50%)" }}>
                <StepCard
                  item={s}
                  index={i}
                  state={stepState(focus, i, steps.length)}
                  size={small ? 44 : 56}
                  style={{ width: small ? 100 : 120 }}
                />
              </div>
            );
          })}
        </div>
      </Panel>
    );
  },
});
