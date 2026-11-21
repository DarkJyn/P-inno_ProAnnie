import { z } from "zod";
import { motion, useReducedMotion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { stepState, useFocusStep } from "../focus";
import { PictureGlyph } from "../pictures";
import { C, Label, Panel, arr, num, pictureItem, str, useEnter, type PictureItem } from "./shared";

const MAX_EVENTS = 8;

function TimelineNode({
  item,
  index,
  state,
  current,
}: {
  item: PictureItem;
  index: number;
  state: "active" | "dim" | "normal";
  current: boolean;
}) {
  const enter = useEnter(index);
  const reduce = useReducedMotion();
  const ring = state === "active" ? C.primary : current ? C.accent : "rgba(45,42,50,.14)";
  return (
    <motion.li
      data-step={index + 1}
      data-state={state}
      aria-current={state === "active" ? "step" : current ? "date" : undefined}
      {...enter}
      animate={{ opacity: state === "dim" ? 0.45 : 1, scale: state === "active" && !reduce ? 1.1 : 1, y: 0 }}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
        flex: "1 1 0%",
        minWidth: 80,
        position: "relative",
        zIndex: 1,
      }}
    >
      <span
        style={{
          width: 76,
          height: 76,
          borderRadius: 999,
          background: C.surface,
          border: `5px solid ${ring}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 3px 0 rgba(45,42,50,.10)",
          position: "relative",
        }}
      >
        <PictureGlyph name={item.picture} size={46} />
        {current && (
          <span style={{ position: "absolute", top: -14, right: -10 }}>
            <PictureGlyph name="star" size={30} />
          </span>
        )}
      </span>
      <Label size="sm">{str(item.label)}</Label>
    </motion.li>
  );
}

export const Timeline = defineComponent({
  name: "Timeline",
  description:
    "Events in time order along a line (days of the week, seasons, growing up, morning to night). 2-7 events. current (1-based) marks now/today with a star.",
  props: z.object({
    events: z.array(pictureItem).describe("2-7 events in order: {label, picture} (max 8)"),
    current: z.number().optional().describe("1-based index of now/today"),
    title: z.string().optional(),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const events = arr<PictureItem>(props.events).slice(0, MAX_EVENTS);
    const current = num(props.current, 0);
    return (
      <Panel kind="timeline" label={str(props.title)}>
        <div style={{ position: "relative", width: "100%", overflowX: "auto", padding: "16px 4px 4px" }}>
          <div
            aria-hidden="true"
            style={{ position: "absolute", left: 40, right: 40, top: 16 + 34, height: 8, borderRadius: 8, background: C.secondary, opacity: 0.35 }}
          />
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", gap: 12, width: "100%", minWidth: events.length * 90 }}>
            {events.map((e, i) => (
              <TimelineNode key={i} item={e} index={i} state={stepState(focus, i, events.length)} current={current === i + 1} />
            ))}
          </ol>
        </div>
      </Panel>
    );
  },
});
