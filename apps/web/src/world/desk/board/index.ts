/** Cảnh "board" (bài làm bằng tay) và "show" (đồ cần lấy, món làm xong). */
import type { DeskSet, DeskSetFactory } from "../set";
import type { DeskShot } from "../types";
import { createDrawing } from "./drawing";
import { createFolding, isStarGuide } from "./folding";
import { createShow } from "./show";

export const createSet: DeskSetFactory<Extract<DeskShot, { type: "board" | "show" }>> = (shot, ctx): DeskSet => {
  if (shot.type === "show") return createShow(shot, ctx);
  return isStarGuide(shot.guide) ? createFolding(shot, ctx) : createDrawing(shot, ctx);
};
