import { createLibrary } from "@openuidev/react-lang";
import { Scene, SCENE_CHILDREN } from "./components/Scene";

/** Thư viện OpenUI của EduKit: root = Scene + 20 component con (tổng 21). */
export const edukitLibrary = createLibrary({
  root: "Scene",
  components: [Scene, ...SCENE_CHILDREN],
  componentGroups: [
    { name: "Root", components: ["Scene"] },
    { name: "Math", components: ["CountingObjects", "NumberLine", "PartWhole", "EqualGroups", "FractionBar", "ClockFace", "ShapeSet", "MeasureBars", "PictureGraph"] },
    { name: "Language", components: ["SyllableBuilder"] },
    { name: "Explain", components: ["ProcessSteps", "Cycle", "LabeledScene", "Compare", "Timeline", "SortGroups", "FoodChain", "Diorama", "Picture"] },
    { name: "Interact", components: ["Quiz"] },
  ],
});

export type EdukitLibrary = typeof edukitLibrary;

/** JSON Schema cho parser phía server (createParser / createStreamingParser). */
export function edukitJSONSchema() {
  return edukitLibrary.toJSONSchema();
}
