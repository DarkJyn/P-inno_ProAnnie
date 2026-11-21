import { z } from "zod";
import { motion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { C, Panel, cat, num, str, useEnter } from "./shared";
import { Equation } from "./v2";

function Plate({ index, count, item }: { index: number; count: number; item: string }) {
  const enter = useEnter(index);
  return (
    <motion.div
      {...enter}
      data-ek-group={index + 1}
      role="group"
      aria-label={`${count}`}
      className="ek-plate"
      style={{
        ["--ek-tile" as string]: cat(index + 1),
        minWidth: 112,
        minHeight: 112,
        maxWidth: 210,
        padding: 18,
        border: `3px solid ${C.ink}`,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <PictureGlyph key={i} name={item} size={count > 6 ? 30 : 42} />
      ))}
    </motion.div>
  );
}

export const EqualGroups = defineComponent({
  name: "EqualGroups",
  description:
    'Equal groups on plates for multiplication and division (grade 2: tables of 2 and 5). groups plates with perGroup items each. mode "multiply" shows perGroup × groups = total (Vietnamese convention: 2 × 3 means 2 taken 3 times); "divide" shows total : groups = perGroup (Vietnamese division sign ":").',
  props: z.object({
    groups: z.number().describe("Number of groups (1-10)"),
    perGroup: z.number().describe("Items in each group (1-10)"),
    item: z.string().describe('Picture key, e.g. "candy"'),
    mode: z.enum(["multiply", "divide"]).optional(),
    showTotal: z.boolean().optional().describe("Show the answer (default true)"),
    label: z.string().optional(),
  }),
  component: ({ props }) => {
    const groups = Math.round(num(props.groups, 1, 0, 10));
    const per = Math.round(num(props.perGroup, 1, 0, 10));
    const item = str(props.item, "star");
    const total = groups * per;
    const show = props.showTotal !== false;
    const eq =
      props.mode === "divide"
        ? `${total} : ${groups} = ${show ? per : "?"}`
        : `${per} × ${groups} = ${show ? total : "?"}`;
    return (
      <Panel kind="equal_groups" label={str(props.label)}>
        <div className="ek-row" style={{ gap: 16 }}>
          {Array.from({ length: groups }, (_, i) => (
            <Plate key={i} index={i} count={per} item={item} />
          ))}
        </div>
        <Equation text={eq} />
      </Panel>
    );
  },
});
