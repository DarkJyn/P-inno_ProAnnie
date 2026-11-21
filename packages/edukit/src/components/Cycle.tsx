import { useId, type ReactElement } from "react";
import { z } from "zod";
import { defineComponent } from "@openuidev/react-lang";
import { useReducedMotion } from "motion/react";
import { stepState, useFocusStep } from "../focus";
import { PictureGlyph } from "../pictures";
import { ArrowRight, C, Panel, StepCard, arr, pictureItem, str, useNarrow, type PictureItem } from "./shared";

const MAX_STEPS = 6;
const R = 36; // bán kính vòng (% của khung vuông)

function polar(deg: number, r = R) {
  const rad = (deg * Math.PI) / 180;
  return { x: 50 + r * Math.cos(rad), y: 50 + r * Math.sin(rad) };
}

/**
 * Bố cục gọn cho khung hẹp (phone): lưới 2 hàng đi theo chiều kim đồng hồ —
 * hàng trên trái→phải, mũi tên xuống ở cột phải, hàng dưới phải→trái, mũi tên lên ở cột trái về bước 1.
 */
function CycleGrid({ steps, focus }: { steps: PictureItem[]; focus: number | null }) {
  const n = steps.length;
  const cols = Math.max(1, Math.ceil(n / 2));
  const colOf = (slot: number) => slot * 2 + 1; // cột lưới của ô thẻ thứ `slot`
  const template = Array.from({ length: cols }, (_, c) => (c < cols - 1 ? "minmax(0,1fr) 22px" : "minmax(0,1fr)")).join(" ");
  const cardW = { width: "100%", minWidth: 0 };
  const small = cols > 2;
  const cells: ReactElement[] = [];
  const arrow = (key: string, col: number, row: number, deg: number, active: boolean) => (
    <div key={key} style={{ gridColumn: col, gridRow: row, display: "flex", alignItems: "center", justifyContent: "center", transform: `rotate(${deg}deg)` }}>
      <div style={{ width: 22, overflow: "visible", display: "flex", justifyContent: "center" }}>
        <div style={{ transform: "scale(0.6)" }}>
          <ArrowRight active={active} />
        </div>
      </div>
    </div>
  );
  const into = (i: number) => stepState(focus, i, n) === "active";
  for (let i = 0; i < n; i++) {
    const top = i < cols;
    const slot = top ? i : cols - 1 - (i - cols);
    cells.push(
      <div key={`s${i}`} style={{ gridColumn: colOf(slot), gridRow: top ? 1 : 3, display: "flex", justifyContent: "center", minWidth: 0 }}>
        <StepCard item={steps[i]} index={i} state={stepState(focus, i, n)} size={small ? 36 : 44} style={cardW} />
      </div>,
    );
  }
  for (let c = 0; c < cols - 1; c++) cells.push(arrow(`t${c}`, colOf(c) + 1, 1, 0, into(c + 1)));
  // xuống: từ cuối hàng trên sang hàng dưới (ô phải nhất)
  if (n > cols) cells.push(arrow("down", colOf(cols - 1), 2, 90, into(cols)));
  for (let i = cols; i < n - 1; i++) {
    const slot = cols - 1 - (i - cols);
    cells.push(arrow(`b${i}`, colOf(slot) - 1, 3, 180, into(i + 1)));
  }
  // về bước 1 (ô trống bên trái hàng dưới nếu n lẻ → thêm mũi tên trái)
  const lastSlot = cols - 1 - (n - 1 - cols);
  if (n > cols && lastSlot > 0) cells.push(arrow("bl", colOf(lastSlot) - 1, 3, 180, false));
  cells.push(arrow("up", colOf(0), 2, -90, into(0)));
  return (
    <div data-layout="grid" style={{ display: "grid", gridTemplateColumns: template, gridTemplateRows: "auto 30px auto", width: "100%", alignItems: "stretch", rowGap: 2 }}>
      {cells}
    </div>
  );
}

export const Cycle = defineComponent({
  name: "Cycle",
  description:
    "Steps arranged in a circle with arrows looping back to the start (water cycle, life cycle of frog/butterfly/chicken/plant, day and night). 3-6 steps in order; optional center picture.",
  props: z.object({
    steps: z.array(pictureItem).describe("3-6 steps in cycle order: {label, picture} (max 6)"),
    center: z.string().optional().describe("Picture key shown in the middle"),
    title: z.string().optional(),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const reduce = useReducedMotion();
    const markerId = `ek-head-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const steps = arr<PictureItem>(props.steps).slice(0, MAX_STEPS);
    const n = Math.max(steps.length, 1);
    const gap = n <= 3 ? 30 : n === 4 ? 24 : 18; // độ hở quanh mỗi thẻ (độ)
    const small = n > 4;
    const [box, narrow] = useNarrow<HTMLDivElement>(440);
    return (
      <Panel kind="cycle" label={str(props.title)}>
        <div ref={box} style={{ width: "100%", display: "flex", justifyContent: "center" }}>
        {narrow && steps.length > 1 ? (
          <CycleGrid steps={steps} focus={focus} />
        ) : (
        <div style={{ position: "relative", width: "100%", maxWidth: "var(--ek-cycle-max, 540px)", aspectRatio: "1 / 1" }}>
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
              <div key={i} style={{ position: "absolute", left: `${p.x.toFixed(2)}%`, top: `${p.y.toFixed(2)}%`, transform: "translate(-50%,-50%)" }}>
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
        )}
        </div>
      </Panel>
    );
  },
});
