/** `plan.kind` → component. Dữ liệu thuần (không React) để prompt, thư viện con và luật phía server cùng dùng. */
import { VISUAL_KINDS, type VisualKind } from "@proannie/contracts";

/** Component chính cho từng `plan.kind`. */
export const KIND_TO_COMPONENT: Record<VisualKind, string> = {
  counting: "CountingObjects",
  number_line: "NumberLine",
  part_whole: "PartWhole",
  equal_groups: "EqualGroups",
  fraction: "FractionBar",
  process_steps: "ProcessSteps",
  cycle: "Cycle",
  labeled_scene: "LabeledScene",
  compare: "Compare",
  timeline: "Timeline",
  clock: "ClockFace",
  shapes: "ShapeSet",
  phonics: "SyllableBuilder",
  sorting: "SortGroups",
  measure: "MeasureBars",
  pictograph: "PictureGraph",
  food_chain: "FoodChain",
};

/** Kind được phép dùng Diorama (sa bàn 3D) thay cho component chính khi chủ đề là hiện tượng tự nhiên. */
export const DIORAMA_KINDS = ["process_steps", "cycle"] as const;

export const isDioramaKind = (kind: string): boolean => (DIORAMA_KINDS as readonly string[]).includes(kind);

/** Mọi component chính mà một kind được dùng: component chính trước, rồi Diorama nếu là kind hiện tượng. */
export const KIND_COMPONENTS = Object.fromEntries(
  VISUAL_KINDS.map((k) => [k, isDioramaKind(k) ? [KIND_TO_COMPONENT[k], "Diorama"] : [KIND_TO_COMPONENT[k]]]),
) as unknown as Record<VisualKind, readonly string[]>;

/** Component luôn có mặt trong mọi thư viện con. */
export const COMMON_COMPONENTS = ["Quiz", "Picture"] as const;
