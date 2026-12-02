import { z } from "zod";
import { MotionConfig, motion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { EdukitStyles, arr, str, useEnter } from "./shared";
import { Picture } from "./Picture";
import { CountingObjects } from "./CountingObjects";
import { NumberLine } from "./NumberLine";
import { PartWhole } from "./PartWhole";
import { EqualGroups } from "./EqualGroups";
import { FractionBar } from "./FractionBar";
import { ProcessSteps } from "./ProcessSteps";
import { Cycle } from "./Cycle";
import { LabeledScene } from "./LabeledScene";
import { Compare } from "./Compare";
import { Timeline } from "./Timeline";
import { ClockFace } from "./ClockFace";
import { ShapeSet } from "./ShapeSet";
import { Quiz } from "./Quiz";
import { SyllableBuilder } from "./SyllableBuilder";
import { SortGroups } from "./SortGroups";
import { MeasureBars } from "./MeasureBars";
import { PictureGraph } from "./PictureGraph";
import { FoodChain } from "./FoodChain";
import { Diorama } from "./Diorama";
import { BACKDROPS, EdukitV2Styles, SceneBackdrop, pickBackdrop } from "./v2";
import { EdukitV3Styles } from "./v3";
import { EdukitV4Styles } from "./v4";

/** Mọi component con được phép đặt trong Scene. */
export const SCENE_CHILDREN = [
  CountingObjects,
  NumberLine,
  PartWhole,
  EqualGroups,
  FractionBar,
  ProcessSteps,
  Cycle,
  LabeledScene,
  Compare,
  Timeline,
  ClockFace,
  ShapeSet,
  SyllableBuilder,
  SortGroups,
  MeasureBars,
  PictureGraph,
  FoodChain,
  Diorama,
  Quiz,
  Picture,
] as const;

type SceneChild = (typeof SCENE_CHILDREN)[number];

/**
 * Scene cho một tập component con. Thư viện đầy đủ dùng mọi component; thư viện con theo `plan.kind`
 * chỉ khai báo component của kind đó (prompt ngắn hơn, và parser bắt được component dùng nhầm).
 */
export function makeScene(children: readonly SceneChild[]) {
  const refs = children.map((c) => c.ref) as unknown as [SceneChild["ref"], SceneChild["ref"], ...SceneChild["ref"][]];
  return defineComponent({
    name: "Scene",
    description:
      "ROOT of every program. A title (icon + max 6 words) above the visuals. children: usually ONE main visual, then a Quiz last if the plan has a quiz.",
    props: z.object({
      title: z.string().describe("Max 6 words, Vietnamese"),
      children: z.array(z.union(refs)).describe("Main visual first, Quiz last"),
      icon: z.string().optional().describe("Picture key shown next to the title"),
      backdrop: z
        .enum(BACKDROPS)
        .optional()
        .describe('Soft background theme: sky, garden, water, space, home, classroom or none. Omit for "auto" (chosen from the pictures)'),
    }),
    component: ({ props, renderNode }) => {
      const enter = useEnter(0);
      const title = str(props.title);
      const theme = pickBackdrop(props.icon, props.children, props.backdrop);
      return (
        <MotionConfig reducedMotion="user">
          <EdukitStyles />
          <EdukitV2Styles />
          <EdukitV3Styles />
          <EdukitV4Styles />
          <div className="ek-scene" data-ek="scene" data-backdrop={theme}>
            <SceneBackdrop theme={theme} />
            {title || props.icon ? (
              <motion.header className="ek-scene-head" {...enter}>
                {props.icon ? (
                  <span className="ek-scene-icon">
                    <PictureGlyph name={props.icon} size={50} />
                  </span>
                ) : null}
                <h2 className="ek-scene-title">{title}</h2>
              </motion.header>
            ) : null}
            <div className="ek-scene-body">{renderNode(arr(props.children))}</div>
          </div>
        </MotionConfig>
      );
    },
  });
}

export const Scene = makeScene(SCENE_CHILDREN);
