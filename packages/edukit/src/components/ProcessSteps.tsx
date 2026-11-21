import { Fragment } from "react";
import { z } from "zod";
import { defineComponent } from "@openuidev/react-lang";
import { stepState, useFocusStep } from "../focus";
import { ArrowRight, Panel, StepCard, arr, pictureItem, str, type PictureItem } from "./shared";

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
    const steps = arr<PictureItem>(props.steps);
    return (
      <Panel kind="process_steps" label={str(props.title)}>
        <ol className="ek-row" style={{ listStyle: "none", margin: 0, padding: "12px 0 0", rowGap: 24 }}>
          {steps.map((s, i) => {
            const state = stepState(focus, i, steps.length);
            return (
              <Fragment key={i}>
                {i > 0 && (
                  <li aria-hidden="true" style={{ display: "flex" }}>
                    <ArrowRight active={state === "active"} />
                  </li>
                )}
                <li>
                  <StepCard item={s} index={i} state={state} />
                </li>
              </Fragment>
            );
          })}
        </ol>
      </Panel>
    );
  },
});
