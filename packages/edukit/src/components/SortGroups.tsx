import { z } from "zod";
import { motion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { stepState, useFocusStep } from "../focus";
import { Panel, arr, cat, str, useEnter } from "./shared";

const sortGroup = z.object({
  label: z.string().describe("Group name, max 6 words, e.g. \"Sống dưới nước\""),
  picture: z.string().optional().describe("Picture key for the group's sign, e.g. \"sea\""),
  items: z.array(z.string()).describe("2-6 picture keys that belong in this group"),
});
type SortGroup = z.infer<typeof sortGroup>;

export const SortGroups = defineComponent({
  name: "SortGroups",
  description:
    "Sorting / classifying (phân loại): 2-3 labelled baskets, each holding the things that belong to it (animals on land vs in water, fruits vs vegetables, living vs non-living). Each basket is one step.",
  props: z.object({
    groups: z.array(sortGroup).describe("2-3 groups in the same order as plan.steps"),
    title: z.string().optional().describe("Short heading, max 6 words"),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const groups = arr<SortGroup>(props.groups).slice(0, 4);
    return (
      <Panel kind="sorting" label={str(props.title)}>
        <div className="ek-sort">
          {groups.map((g, i) => (
            <Basket key={i} group={g} index={i} state={stepState(focus, i, groups.length)} />
          ))}
        </div>
      </Panel>
    );
  },
});

function Basket({ group, index, state }: { group: SortGroup; index: number; state: "active" | "dim" | "normal" }) {
  const enter = useEnter(index);
  const items = arr<string>(group?.items).slice(0, 8);
  const label = str(group?.label);
  return (
    <motion.section
      className="ek-sort-bin"
      data-state={state}
      data-step={index + 1}
      aria-current={state === "active" ? "step" : undefined}
      aria-label={label}
      style={{ ["--ek-tile" as string]: cat(index === 0 ? 6 : index === 1 ? 4 : index === 2 ? 2 : 7) }}
      {...enter}
    >
      <header className="ek-sort-head">
        {group?.picture ? (
          <span className="ek-sort-sign">
            <PictureGlyph name={group.picture} size={40} />
          </span>
        ) : null}
        <span className="ek-label ek-label-sm">{label}</span>
      </header>
      <ul className="ek-sort-items">
        {items.map((k, j) => (
          <li key={j}>
            <PictureGlyph name={k} size={items.length > 4 ? 48 : 58} />
          </li>
        ))}
      </ul>
    </motion.section>
  );
}
