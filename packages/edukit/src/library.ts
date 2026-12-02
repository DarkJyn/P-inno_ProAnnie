import { createLibrary } from "@openuidev/react-lang";
import type { VisualKind } from "@proannie/contracts";
import { Scene, SCENE_CHILDREN, makeScene } from "./components/Scene";
import { COMMON_COMPONENTS, KIND_COMPONENTS } from "./kinds";

/** Thư viện OpenUI của EduKit: root = Scene + 20 component con (tổng 21). Dùng để VẼ mọi chương trình. */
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

const byKind = new Map<VisualKind, EdukitLibrary>();

/**
 * Thư viện con cho một `plan.kind`: Scene + component của kind + Quiz + Picture. Dùng để SINH prompt và schema
 * cho Illustrator (server đã biết kind trước khi gọi AI nên không cần gửi cả 21 component).
 */
export function edukitLibraryFor(kind: VisualKind): EdukitLibrary {
  let lib = byKind.get(kind);
  if (!lib) {
    const names: readonly string[] = [...KIND_COMPONENTS[kind], ...COMMON_COMPONENTS];
    const children = SCENE_CHILDREN.filter((c) => names.includes(c.name));
    lib = createLibrary({
      root: "Scene",
      components: [makeScene(children), ...children],
      componentGroups: [
        { name: "Root", components: ["Scene"] },
        { name: "Main visual", components: [...KIND_COMPONENTS[kind]] },
        { name: "Extras", components: [...COMMON_COMPONENTS] },
      ],
    }) as EdukitLibrary;
    byKind.set(kind, lib);
  }
  return lib;
}

/** JSON Schema cho parser phía server; có `kind` thì chỉ gồm component của kind đó. */
export function edukitJSONSchema(kind?: VisualKind) {
  return (kind ? edukitLibraryFor(kind) : edukitLibrary).toJSONSchema();
}
