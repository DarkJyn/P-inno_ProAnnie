import { z } from "zod";
import { defineComponent } from "@openuidev/react-lang";
import { useFocusStep } from "../focus";
import { PictureGlyph } from "../pictures";
import { DIORAMA_FX, DIORAMA_PLACES, PLACE_HINTS, resolvePlace } from "../diorama/vocab";
import type { SceneState } from "../diorama/state";
import { Panel, arr, cat, pictureItem, str, type PictureItem } from "./shared";
import { ProcessStepsView } from "./ProcessSteps";
import { CycleView } from "./Cycle";

export const MAX_DIORAMA_STEPS = 6;

/** Chỗ cắm canvas 3D (DioramaCanvas). `onFail` = không dùng được 3D, hãy ở lại bản 2D. */
export type DioramaCanvasProps = { state: SceneState; still: boolean; onFail(): void; onReady(): void };

const dioramaStep = pictureItem.extend({
  fx: z.array(z.string()).optional().describe("Effect keys that play during this step"),
});
type DioramaStep = z.infer<typeof dioramaStep>;

const PLACE_LIST = DIORAMA_PLACES.map((p) => `"${p}" (${PLACE_HINTS[p]})`).join("; ");
const FX_LIST = Object.entries(DIORAMA_FX)
  .map(([k, d]) => `"${k}" (${d.hint})`)
  .join("; ");

/** Hàng thẻ bước dưới sa bàn 3D: chữ và nghĩa của hình nằm ở đây (canvas thì aria-hidden). */
export function DioramaSteps({ steps, step, onPick }: { steps: PictureItem[]; step: number; onPick(step: number): void }) {
  return (
    <ol className="ek-dio-steps">
      {steps.map((s, i) => {
        const active = step === i + 1;
        return (
          <li key={i}>
            <button
              type="button"
              className="ek-tap ek-dio-chip"
              data-step={i + 1}
              aria-current={active ? "step" : undefined}
              style={{ ["--ek-tile" as string]: cat(i + 1) }}
              onClick={() => onPick(i + 1)}
            >
              <span className="ek-dio-num" aria-hidden="true">
                {i + 1}
              </span>
              <PictureGlyph name={s?.picture} size={28} />
              <span className="ek-dio-label">{str(s?.label)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export const Diorama = defineComponent({
  name: "Diorama",
  description:
    "A small animated 3D diorama that ACTS OUT a natural phenomenon step by step (why it rains, the water cycle). Pick one place; each step lists the effects that play while Annie talks about it. Effects place themselves. Same number and order of steps as plan.steps.",
  props: z.object({
    place: z.string().describe(`Landscape key. One of: ${PLACE_LIST}`),
    steps: z.array(dioramaStep).describe(`2-6 steps in order: {label, picture, fx}. fx is a list of effect keys from: ${FX_LIST}`),
    things: z
      .array(z.object({ picture: z.string(), label: z.string().optional() }))
      .optional()
      .describe("Up to 4 extra picture keys standing on the ground; usually []"),
    loop: z.boolean().optional().describe("true for a cycle (after the last step it starts again)"),
    title: z.string().optional(),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const steps = arr<DioramaStep>(props.steps)
      .filter((s) => !!s && typeof s === "object")
      .slice(0, MAX_DIORAMA_STEPS);
    const place = resolvePlace(props.place);
    return (
      <Panel kind="diorama" label={str(props.title)}>
        <div className="ek-dio" data-mode="2d" data-place={place} data-loop={props.loop ? "" : undefined}>
          {props.loop ? <CycleView steps={steps} focus={focus} /> : <ProcessStepsView steps={steps} focus={focus} />}
        </div>
      </Panel>
    );
  },
});
