/** Phần 3D của gói Thiên nhiên, chỉ nạp khi bàn học mở. */
import { rainItem } from "@/world/desk/homeProps";
import type { PackDesk } from "../types";

export const item: PackDesk["item"] = { label: "Góc Thiên nhiên", make: rainItem };
