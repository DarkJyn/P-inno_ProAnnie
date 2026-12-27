/** Phần 3D của gói Con vật, chỉ nạp khi bàn học mở. */
import { makeProp } from "@/world/desk/props";
import type { PackDesk } from "../types";

export const item: PackDesk["item"] = {
  label: "Góc Con vật",
  make: () => {
    const { group } = makeProp("frog");
    return { group, play: (k, t) => void group.position.setY(0.25 * k * Math.abs(Math.sin(t * 5))) };
  },
};
