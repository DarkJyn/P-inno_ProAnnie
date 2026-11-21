import { useState } from "react";
import { z } from "zod";
import { motion, useReducedMotion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { C, Label, Panel, arr, pictureItem, speak, str, useEnter, useNarrow, type PictureItem } from "./shared";

const MAX_LABELS = 8;

const AT = {
  top: -90, "top-right": -35, right: 0, "bottom-right": 35,
  bottom: 90, "bottom-left": 145, left: 180, "top-left": -145,
} as const;
type At = keyof typeof AT;

const tagItem = pictureItem.extend({
  at: z.enum(Object.keys(AT) as [At, ...At[]]).optional().describe("Where the tag sits around the picture, e.g. roots at bottom"),
});
type TagItem = PictureItem & { at?: string };

function pos(item: TagItem, i: number, n: number) {
  const deg = item.at && item.at in AT ? AT[item.at as At] : -90 + ((i + 0.5) * 360) / n;
  const rad = (deg * Math.PI) / 180;
  return { x: 50 + 38 * Math.cos(rad), y: 50 + 38 * Math.sin(rad) };
}

function Tag({
  item,
  index,
  n,
  onTap,
  lit,
  inline = false,
}: {
  item: TagItem;
  index: number;
  n: number;
  onTap: () => void;
  lit: boolean;
  /** Bố cục gọn (khung hẹp): nhãn nằm trong hàng bên dưới hình, không định vị quanh hình. */
  inline?: boolean;
}) {
  const enter = useEnter(index + 1);
  const reduce = useReducedMotion();
  const p = pos(item, index, n);
  const label = str(item.label);
  return (
    <div
      style={
        inline
          ? undefined
          : { position: "absolute", left: `${p.x.toFixed(2)}%`, top: `${p.y.toFixed(2)}%`, transform: "translate(-50%,-50%)", width: "max-content", maxWidth: 180 }
      }
    >
      <motion.button
        type="button"
        className="ek-tap"
        data-ek-tag={index + 1}
        aria-label={label}
        onClick={onTap}
        {...enter}
        animate={{ opacity: 1, scale: lit && !reduce ? 1.1 : 1, y: 0 }}
        style={{
          padding: "8px 14px",
          borderColor: lit ? C.primary : undefined,
          maxWidth: 170,
        }}
      >
        {item.picture ? <PictureGlyph name={item.picture} size={36} /> : null}
        <Label size="sm">{label}</Label>
      </motion.button>
    </div>
  );
}

export const LabeledScene = defineComponent({
  name: "LabeledScene",
  description:
    "One big central picture with tappable name tags around it (body parts, parts of a plant, parts of an animal, things in a place). Tapping a tag reads its name aloud. 2-6 labels.",
  props: z.object({
    picture: z.string().describe('Main picture key, e.g. "tree"'),
    labels: z.array(tagItem).describe("2-6 tags: {label, picture, at} (max 8)"),
    title: z.string().optional(),
  }),
  component: ({ props }) => {
    const labels = arr<TagItem>(props.labels).slice(0, MAX_LABELS);
    const enter = useEnter(0);
    const [lit, setLit] = useState<number | null>(null);
    const n = Math.max(labels.length, 1);
    const [box, narrow] = useNarrow<HTMLDivElement>(440);
    const tap = (i: number, l: TagItem) => {
      setLit(i);
      speak(str(l.label), "label");
    };
    return (
      <Panel kind="labeled_scene" label={str(props.title)}>
        <div ref={box} style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        {narrow ? (
          <div data-layout="stack" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, width: "100%" }}>
            <motion.div {...enter}>
              <PictureGlyph name={props.picture} size={120} title={str(props.title) || str(props.picture)} />
            </motion.div>
            <div className="ek-row">
              {labels.map((l, i) => (
                <Tag key={i} item={l} index={i} n={n} lit={lit === i} inline onTap={() => tap(i, l)} />
              ))}
            </div>
          </div>
        ) : (
        <div style={{ position: "relative", width: "100%", maxWidth: "var(--ek-figure-max, 600px)", aspectRatio: "4 / 3" }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style={{ position: "absolute", inset: 0 }} aria-hidden="true">
            {labels.map((l, i) => {
              const p = pos(l, i, n);
              return (
                <line
                  key={i}
                  x1={50}
                  y1={50}
                  x2={50 + (p.x - 50) * 0.7}
                  y2={50 + (p.y - 50) * 0.7}
                  stroke={lit === i ? C.primary : C.inkSoft}
                  strokeWidth={3}
                  strokeDasharray="2 6"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  opacity={0.6}
                />
              );
            })}
          </svg>
          <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)" }}>
            <motion.div {...enter}>
              <PictureGlyph name={props.picture} size={150} title={str(props.title) || str(props.picture)} />
            </motion.div>
          </div>
          {labels.map((l, i) => (
            <Tag
              key={i}
              item={l}
              index={i}
              n={n}
              lit={lit === i}
              onTap={() => {
                setLit(i);
                speak(str(l.label), "label");
              }}
            />
          ))}
        </div>
        )}
        </div>
      </Panel>
    );
  },
});
