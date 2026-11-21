import { Fragment, useState } from "react";
import { z } from "zod";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { C, Panel, arr, num, speak, str, useEnter } from "./shared";
import { Equation } from "./v2";

const MAX_PER_GROUP = 20;
const MAX_GROUPS = 4;

function Item({
  picture,
  index,
  order,
  crossed,
  onTap,
}: {
  picture: string;
  index: number;
  order: number | null;
  crossed: boolean;
  onTap: () => void;
}) {
  const enter = useEnter(index);
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      className={`ek-tap${crossed ? " ek-crossed" : ""}`}
      aria-pressed={order != null}
      aria-label={order != null ? `Đã đếm ${order}` : crossed ? "Bớt đi" : "Chạm để đếm"}
      disabled={crossed}
      onClick={onTap}
      {...enter}
      whileTap={reduce ? undefined : { scale: 0.9 }}
      style={{ width: 72, height: 72, padding: 4 }}
    >
      <PictureGlyph name={picture} size={56} />
      <AnimatePresence>
        {order != null && (
          <motion.span
            className="ek-count-badge"
            initial={reduce ? false : { scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            aria-hidden="true"
          >
            {order}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export const CountingObjects = defineComponent({
  name: "CountingObjects",
  description:
    'Countable pictures the child can tap one by one to count. groups=[5] shows 5 items; groups=[3,2] with op "+" shows 3 + 2 = 5; groups=[5,2] with op "-" shows 5 items with 2 crossed out (5 - 2 = 3); subtraction uses only the first 2 groups (start, taken away ≤ start). "+" may join up to 4 groups. Max 4 groups, max 20 per group.',
  props: z.object({
    item: z.string().describe('Picture key of the object, e.g. "apple"'),
    groups: z.array(z.number()).describe("Item count per group, e.g. [3, 2]"),
    op: z.enum(["+", "-"]).optional().describe('"+" join groups, "-" take away the 2nd number'),
    label: z.string().optional().describe("Short heading, max 6 words"),
    showTotal: z.boolean().optional().describe("Show the result number (default true). false when the quiz asks for it"),
  }),
  component: ({ props }) => {
    const picture = str(props.item, "star");
    const op = props.op === "-" ? "-" : props.op === "+" ? "+" : null;
    let groups = arr<unknown>(props.groups)
      .slice(0, MAX_GROUPS)
      .map((g) => Math.round(num(g, 0, 0, MAX_PER_GROUP)));
    // "-": chỉ dùng 2 nhóm đầu (số ban đầu, số bị bớt); số bị bớt không vượt số ban đầu.
    if (op === "-" && groups.length >= 2) groups = [groups[0], Math.min(groups[1], groups[0])];
    const showTotal = props.showTotal !== false;
    const [counted, setCounted] = useState<string[]>([]);

    // "-" : nhóm 1 là số ban đầu, nhóm 2 là số bị bớt (gạch trên chính các vật của nhóm 1)
    const render: { key: string; crossed: boolean }[][] =
      op === "-" && groups.length >= 2
        ? [Array.from({ length: groups[0] }, (_, i) => ({ key: `0-${i}`, crossed: i >= groups[0] - groups[1] }))]
        : groups.map((g, gi) => Array.from({ length: g }, (_, i) => ({ key: `${gi}-${i}`, crossed: false })));

    const total =
      op === "-" && groups.length >= 2 ? groups[0] - groups[1] : groups.reduce((a, b) => a + b, 0);
    const countable = render.flat().filter((x) => !x.crossed).length;
    const done = countable > 0 && counted.length >= countable;

    const tap = (key: string) => {
      if (counted.includes(key)) {
        setCounted(counted.filter((k) => k !== key));
        return;
      }
      speak(String(counted.length + 1), "count");
      setCounted([...counted, key]);
    };

    let idx = 0;
    return (
      <Panel kind="counting" label={str(props.label)}>
        <div className="ek-row" style={{ gap: 16 }}>
          {render.map((group, gi) => (
            <Fragment key={gi}>
              {gi > 0 && <span className="ek-op" aria-hidden="true">{op ?? "+"}</span>}
              <div className="ek-group ek-tray" data-tens={group.length > 5 ? "true" : undefined} role="group" aria-label={`${group.length}`}>
                {group.map((it) => {
                  const pos = counted.indexOf(it.key);
                  return (
                    <Item
                      key={it.key}
                      picture={picture}
                      index={idx++}
                      order={pos >= 0 ? pos + 1 : null}
                      crossed={it.crossed}
                      onTap={() => tap(it.key)}
                    />
                  );
                })}
              </div>
            </Fragment>
          ))}
        </div>
        <div className="ek-row" aria-live="polite" style={{ gap: 12 }}>
          {groups.length >= 2 && op ? (
            <Equation text={`${(op === "-" ? groups.slice(0, 2) : groups).join(` ${op} `)} = ${showTotal ? total : "?"}`} />
          ) : showTotal ? (
            <span className="ek-big-num">{total}</span>
          ) : null}
          {counted.length > 0 && (
            <span
              data-ek-counted={counted.length}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 16px",
                borderRadius: 999,
                background: done ? `color-mix(in srgb, ${C.success} 18%, ${C.surface})` : `color-mix(in srgb, ${C.accent} 35%, ${C.surface})`,
                border: `3px solid ${done ? C.success : C.accent}`,
                color: C.ink,
                fontWeight: 800,
                fontSize: 28,
              }}
            >
              <PictureGlyph name={done ? "check" : "hand"} size={30} />
              {counted.length}
            </span>
          )}
        </div>
      </Panel>
    );
  },
});
