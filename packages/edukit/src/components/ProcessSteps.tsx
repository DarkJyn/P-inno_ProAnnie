import { Fragment, type ReactElement } from "react";
import { z } from "zod";
import { defineComponent } from "@openuidev/react-lang";
import { stepState, useFocusStep } from "../focus";
import { Panel, arr, cat, pictureItem, str, type PictureItem } from "./shared";
import { ClayArrow, StepTile } from "./v2";

/** Hàng bước trái→phải (phần thân của ProcessSteps; Diorama dùng lại làm bản 2D). */
export function ProcessStepsView({ steps, focus }: { steps: PictureItem[]; focus: number | null }): ReactElement {
  return (
    <div style={{ position: "relative", width: "100%" }}>
      {/* "con đường" nhạt chạy dưới các bước */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "6%",
          right: "6%",
          top: "50%",
          height: 18,
          marginTop: 6,
          borderRadius: 999,
          background: "var(--ek-color-bg-sunk, #FFF1D6)",
          backgroundImage: "repeating-linear-gradient(90deg, transparent 0 14px, rgb(255 255 255 / .9) 14px 28px)",
          backgroundSize: "100% 4px",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />
      <ol className="ek-row" style={{ listStyle: "none", margin: 0, padding: "16px 0 4px", rowGap: 28, position: "relative" }}>
        {steps.map((s, i) => {
          const state = stepState(focus, i, steps.length);
          return (
            <Fragment key={i}>
              {i > 0 && (
                <li aria-hidden="true" style={{ display: "flex" }}>
                  <ClayArrow color={cat(i + 1)} active={state === "active"} />
                </li>
              )}
              <li>
                <StepTile item={s} index={i} state={state} size={68} style={{ width: "clamp(112px,20vw,156px)" }} />
              </li>
            </Fragment>
          );
        })}
      </ol>
    </div>
  );
}

export const ProcessSteps = defineComponent({
  name: "ProcessSteps",
  description:
    "Numbered steps left-to-right with arrows (seed to plant, an experiment, a how-to). 2-5 steps in the same order as plan.steps. The step Annie is talking about lights up.",
  props: z.object({
    steps: z.array(pictureItem).describe("2-5 steps: {label, picture}"),
    title: z.string().optional().describe("Short heading, max 6 words"),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    return (
      <Panel kind="process_steps" label={str(props.title)}>
        <ProcessStepsView steps={arr<PictureItem>(props.steps)} focus={focus} />
      </Panel>
    );
  },
});
