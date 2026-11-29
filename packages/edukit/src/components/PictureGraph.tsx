import { z } from "zod";
import { motion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { stepState, useFocusStep } from "../focus";
import { Panel, arr, cat, num, str, useEnter } from "./shared";

const graphRow = z.object({
  label: z.string().describe("Max 6 words"),
  picture: z.string().describe("Picture key stacked in this column"),
  count: z.number().describe("How many, 0-10"),
});
type GraphRow = z.infer<typeof graphRow>;

export const PictureGraph = defineComponent({
  name: "PictureGraph",
  description:
    "Picture graph / pictograph (biểu đồ tranh): columns of stacked pictures to count and compare which has most or fewest. Each column is one step.",
  props: z.object({
    rows: z.array(graphRow).describe("2-5 columns"),
    showCounts: z.boolean().optional().describe("false hides the numbers under each column when the quiz asks for them"),
    title: z.string().optional().describe("Short heading, max 6 words"),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const rows = arr<GraphRow>(props.rows).slice(0, 6);
    const counts = rows.map((r) => Math.round(num(r?.count, 0, 0, 10)));
    const max = Math.max(1, ...counts);
    const show = props.showCounts !== false;
    return (
      <Panel kind="pictograph" label={str(props.title)}>
        <div className="ek-graph" style={{ ["--ek-rows" as string]: max }}>
          {rows.map((r, i) => (
            <Column key={i} row={r} count={counts[i]} index={i} show={show} state={stepState(focus, i, rows.length)} />
          ))}
        </div>
      </Panel>
    );
  },
});

function Column({ row, count, index, show, state }: { row: GraphRow; count: number; index: number; show: boolean; state: "active" | "dim" | "normal" }) {
  const enter = useEnter(index);
  const label = str(row?.label);
  return (
    <motion.div
      className="ek-graph-col"
      data-state={state}
      data-step={index + 1}
      aria-current={state === "active" ? "step" : undefined}
      aria-label={show ? `${label}: ${count}` : label}
      style={{ ["--ek-tile" as string]: cat(index + 1) }}
      {...enter}
    >
      <ol className="ek-graph-stack">
        {Array.from({ length: count }, (_, j) => (
          <li key={j}>
            <PictureGlyph name={row?.picture} size={40} />
          </li>
        ))}
      </ol>
      <span className="ek-graph-num" data-hidden={show ? undefined : true}>
        {show ? count : "?"}
      </span>
      <span className="ek-graph-foot">
        <PictureGlyph name={row?.picture} size={32} />
        <span className="ek-label ek-label-sm">{label}</span>
      </span>
    </motion.div>
  );
}
