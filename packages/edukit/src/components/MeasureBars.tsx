import { z } from "zod";
import { motion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { stepState, useFocusStep } from "../focus";
import { Label, Panel, arr, cat, num, str, useEnter } from "./shared";

const measureItem = z.object({
  label: z.string().describe("Max 6 words"),
  picture: z.string().optional(),
  length: z.number().describe("Length or height in whole units, 1-12"),
});
type MeasureItem = z.infer<typeof measureItem>;

const MAX_UNITS = 12;

export const MeasureBars = defineComponent({
  name: "MeasureBars",
  description:
    "Measuring and comparing length or height with unit blocks and a ruler (dài – ngắn, cao – thấp, xếp từ ngắn đến dài). Each item is one step. mode \"height\" stands things up as columns.",
  props: z.object({
    items: z.array(measureItem).describe("2-4 things to measure"),
    mode: z.enum(["length", "height"]).optional().describe('"length" = bars left to right (default), "height" = columns'),
    unit: z.string().optional().describe('Unit name shown on the ruler, e.g. "ô", "gang tay", "cm"'),
    showNumbers: z.boolean().optional().describe("false hides the measured numbers when the quiz asks for them"),
    title: z.string().optional().describe("Short heading, max 6 words"),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const items = arr<MeasureItem>(props.items).slice(0, 5);
    const lens = items.map((it) => Math.round(num(it?.length, 1, 1, MAX_UNITS)));
    const max = Math.max(1, ...lens);
    const height = props.mode === "height";
    const show = props.showNumbers !== false;
    const unit = str(props.unit);
    return (
      <Panel kind="measure" label={str(props.title)}>
        <div className="ek-measure-wrap">
          <div className={height ? "ek-measure ek-measure--h" : "ek-measure"} style={{ ["--ek-units" as string]: max }}>
            {items.map((it, i) => (
              <Bar key={i} item={it} len={lens[i]} index={i} height={height} show={show} unit={unit} state={stepState(focus, i, items.length)} />
            ))}
            {!height ? <Ruler max={max} unit={unit} /> : null}
          </div>
        </div>
      </Panel>
    );
  },
});

function Bar({
  item,
  len,
  index,
  height,
  show,
  unit,
  state,
}: {
  item: MeasureItem;
  len: number;
  index: number;
  height: boolean;
  show: boolean;
  unit: string;
  state: "active" | "dim" | "normal";
}) {
  const enter = useEnter(index);
  const label = str(item?.label);
  return (
    <motion.div
      className="ek-measure-row"
      data-state={state}
      data-step={index + 1}
      aria-current={state === "active" ? "step" : undefined}
      aria-label={show ? `${label}: ${len} ${unit}`.trim() : label}
      style={{ ["--ek-tile" as string]: cat(index + 1) }}
      {...enter}
    >
      <span className="ek-measure-pic">
        <PictureGlyph name={item?.picture} size={height ? 56 : 48} />
        {!height ? <span className="ek-measure-name">{label}</span> : null}
      </span>
      <span className="ek-measure-bar" style={{ ["--ek-len" as string]: len }}>
        {Array.from({ length: len }, (_, j) => (
          <i key={j} />
        ))}
        {show ? <b className="ek-measure-num">{len}</b> : null}
      </span>
      {height ? <Label size="sm">{label}</Label> : null}
    </motion.div>
  );
}

function Ruler({ max, unit }: { max: number; unit: string }) {
  return (
    <div className="ek-ruler" aria-hidden="true">
      <span className="ek-measure-pic" />
      <span className="ek-ruler-scale" style={{ ["--ek-len" as string]: max }}>
        {Array.from({ length: max + 1 }, (_, j) => (
          <span key={j} className="ek-ruler-tick" style={{ left: `calc(${j} * var(--ek-unit))` }}>
            {j}
          </span>
        ))}
      </span>
      <span className="ek-ruler-unit">{unit}</span>
    </div>
  );
}
