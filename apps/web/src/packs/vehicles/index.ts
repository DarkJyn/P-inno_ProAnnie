/** Gói "Xe cộ". Số đo là mức thường gặp, làm tròn mạnh: chỉ dùng để so hơn kém. Tốc độ là lúc chạy bình thường. */
import type { PackComponent, TopicPack } from "../types";
import clips from "./clips.json";

const ROAD = { đi: ["trên đường"] };
const SKY = { đi: ["trên trời"] };
const WATER = { đi: ["trên mặt nước"] };

const components: Record<string, PackComponent> = {
  bike: { prop: "bike", names: ["xe đạp"], amounts: { weightKg: 15, heightCm: 100, speedKmh: 15 }, counts: { "bánh xe": 2 }, groups: ROAD, parts: [{ name: "bàn đạp", use: "đạp cho xe chạy" }, { name: "phanh", use: "giúp xe dừng lại" }] },
  motorbike: { prop: "motorbike", names: ["xe máy"], amounts: { weightKg: 110, heightCm: 110, speedKmh: 40 }, counts: { "bánh xe": 2 }, groups: ROAD },
  car: { prop: "car", names: ["ô tô", "xe hơi"], amounts: { weightKg: 1400, heightCm: 150, speedKmh: 80 }, counts: { "bánh xe": 4 }, groups: ROAD, parts: [{ name: "bánh xe", use: "lăn trên đường" }, { name: "đèn xe", use: "soi sáng khi trời tối" }] },
  bus: { prop: "bus", names: ["xe buýt"], amounts: { weightKg: 12000, heightCm: 300, speedKmh: 50 }, groups: ROAD },
  train: { prop: "train", names: ["tàu hỏa", "xe lửa"], amounts: { weightKg: 400000, heightCm: 400, speedKmh: 100 } },
  plane: { prop: "plane", names: ["máy bay"], amounts: { weightKg: 70000, heightCm: 1200, speedKmh: 850 }, groups: SKY, parts: [{ name: "đôi cánh", use: "nâng máy bay lên cao" }, { name: "động cơ", use: "đẩy máy bay lao về phía trước" }] },
  rocket: { prop: "rocket", names: ["tên lửa"], amounts: { weightKg: 500000, heightCm: 5000, speedKmh: 28000 }, groups: SKY },
  boat: { prop: "boat", names: ["con thuyền", "thuyền"], amounts: { weightKg: 200, speedKmh: 10 }, groups: WATER },
  ship: { prop: "ship", names: ["tàu thủy"], amounts: { weightKg: 20000000, heightCm: 3000, speedKmh: 35 }, groups: WATER },
};

export const vehicles: TopicPack = {
  id: "vehicles",
  title: "Xe cộ",
  about: "Ô tô, tàu hỏa, máy bay, tàu thủy…",
  scope: {
    vi: "xe cộ, tàu hỏa, tàu thuyền, máy bay, tên lửa",
    en: "A curious question about vehicles: cars, bikes, trains, boats, ships, planes or rockets",
  },
  hello: "Đây là góc xe cộ! Bé hỏi Annie về ô tô, tàu hỏa hay máy bay nhé.",
  invite: "Bé muốn hỏi gì về xe, tàu và máy bay nào?",
  which: "cái nào",
  components,
  formats: ["compare", "sorting", "labeled_scene", "process_steps", "cycle", "timeline"],
  lessons: {},
  clips,
  loadDesk: () => import("./desk"),
};
