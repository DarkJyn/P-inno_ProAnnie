import { useContext, useState } from "react";
import { z } from "zod";
import { useReducedMotion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { useFocusStep } from "../focus";
import { PictureGlyph } from "../pictures";
import { DIORAMA_FX, DIORAMA_PLACES, PLACE_HINTS, resolvePlace } from "../diorama/vocab";
import { sceneAt } from "../diorama/state";
import { useDioramaStep } from "../diorama/useDioramaStep";
import { DioramaCanvas, DioramaLoadContext } from "../diorama/DioramaCanvas";
import { Panel, arr, cat, pictureItem, str, type PictureItem } from "./shared";
import { ProcessStepsView } from "./ProcessSteps";
import { CycleView } from "./Cycle";

export const MAX_DIORAMA_STEPS = 6;

export type { DioramaCanvasProps } from "../diorama/DioramaCanvas";

const dioramaStep = pictureItem.extend({
  fx: z.array(z.string()).optional().describe("Effect keys that play during this step"),
});
type DioramaStep = z.infer<typeof dioramaStep>;

const PLACE_LIST = DIORAMA_PLACES.map((p) => `"${p}" (${PLACE_HINTS[p]})`).join("; ");
const FX_LIST = Object.entries(DIORAMA_FX)
  .map(([k, d]) => `"${k}" (${d.hint})`)
  .join("; ");

/**
 * Hàng thẻ bước nằm đè ở mép dưới sa bàn 3D. Bé 5–8 tuổi chưa đọc tốt và lời đã do Annie nói,
 * nên thẻ chỉ có số + hình; nhãn chữ nằm trong aria-label / title (canvas thì aria-hidden).
 */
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
              aria-label={`Bước ${i + 1}: ${str(s?.label)}`}
              title={str(s?.label)}
              style={{ ["--ek-tile" as string]: cat(i + 1) }}
              onClick={() => onPick(i + 1)}
            >
              <span className="ek-dio-num" aria-hidden="true">
                {i + 1}
              </span>
              <PictureGlyph name={s?.picture} size={34} />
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
    const loop = !!props.loop;
    const load = useContext(DioramaLoadContext);
    const reduce = !!useReducedMotion();
    // "2d" cho tới khi engine báo sẵn sàng; engine hỏng thì ở lại 2D cho hết lần hiển thị này.
    const [mode, setMode] = useState<"2d" | "3d">("2d");
    const [failed, setFailed] = useState(false);
    // Tự diễn ngay từ lúc engine còn đang nạp (không chờ mode = "3d"): state đầu tiên engine nhận phải là bước 1,
    // nếu không sa bàn sẽ mở màn bằng cảnh cuối (mưa) rồi mới lùi về nắng.
    const { step, replay } = useDioramaStep({ count: steps.length, focus, loop, enabled: !failed && !reduce });
    return (
      <Panel kind="diorama" label={str(props.title)}>
        <div className="ek-dio" data-mode={mode} data-place={place} data-loop={loop ? "" : undefined}>
          {failed ? null : (
            <div className="ek-dio-frame">
              <DioramaCanvas
                state={sceneAt(place, steps, step)}
                still={reduce}
                load={load}
                onReady={() => setMode("3d")}
                onFail={() => {
                  setFailed(true);
                  setMode("2d");
                }}
              />
              {mode === "3d" ? <DioramaSteps steps={steps} step={step} onPick={replay} /> : null}
            </div>
          )}
          {mode === "3d" ? null : loop ? (
            <CycleView steps={steps} focus={focus} />
          ) : (
            <ProcessStepsView steps={steps} focus={focus} />
          )}
        </div>
      </Panel>
    );
  },
});
