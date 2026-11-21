import { type ReactElement } from "react";
import { z } from "zod";
import { defineComponent } from "@openuidev/react-lang";
import { useReducedMotion } from "motion/react";
import { stepState, useFocusStep } from "../focus";
import { PictureGlyph } from "../pictures";
import { C, Panel, arr, cat, pictureItem, str, useNarrow, type PictureItem } from "./shared";
import { ClayArrow, StepTile } from "./v2";

const MAX_STEPS = 6;
const R = 36; // bán kính vòng (% của khung vuông)

function polar(deg: number, r = R) {
  const rad = (deg * Math.PI) / 180;
  return { x: 50 + r * Math.cos(rad), y: 50 + r * Math.sin(rad) };
}
const p2 = (v: number) => v.toFixed(2);

/**
 * Bố cục gọn cho khung hẹp (phone): lưới 2 hàng đi theo chiều kim đồng hồ —
 * hàng trên trái→phải, mũi tên xuống ở cột phải, hàng dưới phải→trái, mũi tên lên ở cột trái về bước 1.
 */
function CycleGrid({ steps, focus }: { steps: PictureItem[]; focus: number | null }) {
  const n = steps.length;
  const cols = Math.max(1, Math.ceil(n / 2));
  const colOf = (slot: number) => slot * 2 + 1; // cột lưới của ô thẻ thứ `slot`
  const template = Array.from({ length: cols }, (_, c) => (c < cols - 1 ? "minmax(0,1fr) 26px" : "minmax(0,1fr)")).join(" ");
  const cardW = { width: "100%", minWidth: 0 };
  const small = cols > 2;
  const cells: ReactElement[] = [];
  // mũi tên vào bước `to` (0-based) mang màu của bước đó
  const arrow = (key: string, col: number, row: number, deg: number, to: number) => (
    <div
      key={key}
      data-arrow={to + 1}
      style={{ gridColumn: col, gridRow: row, display: "flex", alignItems: "center", justifyContent: "center", transform: `rotate(${deg}deg)` }}
    >
      <ClayArrow color={cat(to + 1)} active={stepState(focus, to, n) === "active"} width={28} />
    </div>
  );
  for (let i = 0; i < n; i++) {
    const top = i < cols;
    const slot = top ? i : cols - 1 - (i - cols);
    cells.push(
      <div key={`s${i}`} style={{ gridColumn: colOf(slot), gridRow: top ? 1 : 3, display: "flex", justifyContent: "center", minWidth: 0 }}>
        <StepTile item={steps[i]} index={i} state={stepState(focus, i, n)} size={small ? 44 : 54} style={cardW} />
      </div>,
    );
  }
  for (let c = 0; c < cols - 1; c++) cells.push(arrow(`t${c}`, colOf(c) + 1, 1, 0, c + 1));
  // xuống: từ cuối hàng trên sang hàng dưới (ô phải nhất)
  if (n > cols) cells.push(arrow("down", colOf(cols - 1), 2, 90, cols));
  for (let i = cols; i < n - 1; i++) {
    const slot = cols - 1 - (i - cols);
    cells.push(arrow(`b${i}`, colOf(slot) - 1, 3, 180, i + 1));
  }
  // về bước 1 (ô trống bên trái hàng dưới nếu n lẻ → thêm mũi tên trái)
  const lastSlot = cols - 1 - (n - 1 - cols);
  if (n > cols && lastSlot > 0) cells.push(arrow("bl", colOf(lastSlot) - 1, 3, 180, 0));
  cells.push(arrow("up", colOf(0), 2, -90, 0));
  return (
    <div data-layout="grid" style={{ display: "grid", gridTemplateColumns: template, gridTemplateRows: "auto 40px auto", width: "100%", alignItems: "stretch", rowGap: 4, paddingTop: 14 }}>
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
    const steps = arr<PictureItem>(props.steps).slice(0, MAX_STEPS);
    const n = Math.max(steps.length, 1);
    const gap = n <= 3 ? 30 : n === 4 ? 25 : 19; // độ hở quanh mỗi thẻ (độ)
    const small = n > 4;
    const [box, narrow] = useNarrow<HTMLDivElement>(440);
    return (
      <Panel kind="cycle" label={str(props.title)}>
        <div ref={box} style={{ width: "100%", display: "flex", justifyContent: "center" }}>
          {narrow && steps.length > 1 ? (
            <CycleGrid steps={steps} focus={focus} />
          ) : (
            <div style={{ position: "relative", width: "100%", maxWidth: "var(--ek-cycle-max, 540px)", aspectRatio: "1 / 1" }}>
              <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden="true">
                {/* đường ray tròn nhạt làm nền cho vòng */}
                <circle cx="50" cy="50" r={R} fill="none" stroke="var(--ek-color-bg-sunk, #FFF1D6)" strokeWidth={7} />
                {steps.length > 1 &&
                  steps.map((_, i) => {
                    const to = (i + 1) % n;
                    const a0 = -90 + (i * 360) / n + gap;
                    const a1 = -90 + ((i + 1) * 360) / n - gap;
                    const p0 = polar(a0);
                    const p1 = polar(a1 - 3);
                    const tip = polar(a1);
                    const into = stepState(focus, to, n) === "active";
                    const dim = focus != null && !into && stepState(focus, to, n) === "dim";
                    const color = into ? C.primary : cat(to + 1);
                    const d = `M${p2(p0.x)} ${p2(p0.y)} A${R} ${R} 0 0 1 ${p2(p1.x)} ${p2(p1.y)}`;
                    // đầu mũi tên: tam giác theo tiếp tuyến chiều kim đồng hồ tại `tip`
                    const t = ((a1 + 90) * Math.PI) / 180;
                    const nx = Math.cos(t + Math.PI / 2);
                    const ny = Math.sin(t + Math.PI / 2);
                    const back = { x: tip.x - Math.cos(t) * 4.2, y: tip.y - Math.sin(t) * 4.2 };
                    const head = `M${p2(tip.x + Math.cos(t) * 1.2)} ${p2(tip.y + Math.sin(t) * 1.2)}L${p2(back.x + nx * 3.2)} ${p2(back.y + ny * 3.2)}L${p2(back.x - nx * 3.2)} ${p2(back.y - ny * 3.2)}Z`;
                    return (
                      <g key={i} data-arrow={i + 1} data-active={into || undefined} opacity={dim ? 0.8 : 1}>
                        <path d={d} fill="none" stroke={C.ink} strokeWidth={into ? 4.6 : 3.8} strokeLinecap="round" />
                        <path d={d} fill="none" stroke={color} strokeWidth={into ? 2.6 : 2} strokeLinecap="round" />
                        {!reduce && (
                          <path
                            d={d}
                            className={into ? "ek-flow" : focus == null ? "ek-flow-once" : undefined}
                            fill="none"
                            stroke={C.surface}
                            strokeWidth={0.9}
                            strokeLinecap="round"
                            opacity={into || focus == null ? 0.85 : 0}
                            style={{ animationDelay: `${i * 0.3}s` }}
                          />
                        )}
                        <path d={head} fill={color} stroke={C.ink} strokeWidth={1} strokeLinejoin="round" />
                      </g>
                    );
                  })}
              </svg>
              {props.center ? (
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    transform: "translate(-50%,-50%)",
                    width: small ? "22%" : "26%",
                    aspectRatio: "1 / 1",
                    borderRadius: 999,
                    background: C.surface,
                    border: `3px dashed var(--ek-color-border, #F6E3BF)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <PictureGlyph name={props.center} size={small ? 60 : 84} />
                </div>
              ) : null}
              {steps.map((s, i) => {
                const p = polar(-90 + (i * 360) / n);
                return (
                  <div key={i} style={{ position: "absolute", left: `${p2(p.x)}%`, top: `${p2(p.y)}%`, transform: "translate(-50%,-50%)" }}>
                    <StepTile item={s} index={i} state={stepState(focus, i, steps.length)} size={small ? 50 : 64} style={{ width: small ? 112 : 136 }} />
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
