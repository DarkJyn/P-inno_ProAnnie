/**
 * Gói "Con vật". Số đo là mức thường gặp của con trưởng thành, làm tròn mạnh: chỉ dùng để so hơn kém.
 * Con nào mô hình không thấy chân (trâu, ngựa chỉ có đầu; vịt, bướm giấu chân) thì không ghi số chân.
 * Cân nặng, chiều cao tới vai hoặc đỉnh đầu, tốc độ chạy nhanh nhất hay được nêu trong sách phổ thông về động vật.
 */
import type { PackComponent, TopicPack } from "../types";
import clips from "./clips.json";

const LAND = { "nơi sống": ["trên cạn"], "di chuyển": ["đi"] };
const WATER = { "nơi sống": ["dưới nước"], "di chuyển": ["bơi"] };
const FLY = { "di chuyển": ["bay"] };
const GRASS = { "thức ăn": ["cỏ"] };
const MEAT = { "thức ăn": ["thịt"] };

const components: Record<string, PackComponent> = {
  cat: { prop: "cat", names: ["con mèo", "mèo"], amounts: { weightKg: 4, heightCm: 25, speedKmh: 48 }, counts: { chân: 4 }, groups: LAND, eats: ["fish"], parts: [{ name: "râu", use: "dò đường trong bóng tối" }, { name: "móng vuốt", use: "leo trèo" }] },
  dog: { prop: "dog", names: ["con chó", "chó"], amounts: { weightKg: 20, heightCm: 55, speedKmh: 45 }, counts: { chân: 4 }, groups: LAND, parts: [{ name: "mũi", use: "ngửi mùi rất giỏi" }, { name: "đuôi", use: "vẫy khi vui" }] },
  chicken: { prop: "chicken", names: ["con gà", "gà mái", "gà trống"], amounts: { weightKg: 2.5, heightCm: 40, speedKmh: 14 }, counts: { chân: 2 }, groups: LAND, eats: ["corn", "worm"], stages: ["egg", "chick", "chicken"] },
  chick: { prop: "chick", names: ["gà con"], amounts: { weightKg: 0.04, heightCm: 8 }, counts: { chân: 2 }, groups: LAND, eats: ["worm"] },
  duck: { prop: "duck", names: ["con vịt", "vịt"], amounts: { weightKg: 1.2, heightCm: 35 }, eats: ["worm"], parts: [{ name: "cái mỏ dẹt", use: "mò thức ăn dưới nước" }, { name: "bộ lông", use: "giữ cho vịt không bị ướt" }] },
  bird: { prop: "bird", names: ["con chim", "chim"], amounts: { weightKg: 0.03, heightCm: 12 }, counts: { chân: 2 }, groups: FLY, eats: ["worm", "caterpillar"], parts: [{ name: "đôi cánh", use: "bay lên trời" }, { name: "cái mỏ", use: "mổ thức ăn" }] },
  eagle: { prop: "eagle", names: ["chim đại bàng", "đại bàng"], amounts: { weightKg: 5, heightCm: 80, speedKmh: 120 }, counts: { chân: 2 }, groups: { ...FLY, ...MEAT } },
  fish: { prop: "fish", names: ["con cá", "cá"], amounts: { weightKg: 1, lengthCm: 25 }, groups: WATER, parts: [{ name: "vây", use: "bơi và giữ thăng bằng" }, { name: "mang", use: "thở dưới nước" }] },
  whale: { prop: "whale", names: ["cá voi"], amounts: { weightKg: 100000, lengthCm: 2500, speedKmh: 30 }, groups: WATER },
  frog: { prop: "frog", names: ["con ếch", "ếch"], amounts: { weightKg: 0.03, heightCm: 6 }, counts: { chân: 4 }, eats: ["worm"], stages: ["egg", "tadpole", "frog"], parts: [{ name: "chân sau", use: "nhảy thật xa" }, { name: "cái lưỡi", use: "bắt mồi rất nhanh" }] },
  tadpole: { prop: "tadpole", names: ["nòng nọc"], groups: WATER },
  egg: { prop: "egg", names: ["quả trứng", "trứng"] },
  butterfly: { prop: "butterfly", names: ["con bướm", "bướm"], amounts: { weightKg: 0.0005 }, groups: FLY, stages: ["egg", "caterpillar", "chrysalis", "butterfly"], parts: [{ name: "đôi cánh", use: "bay từ hoa này sang hoa khác" }, { name: "cái vòi", use: "hút mật hoa" }] },
  caterpillar: { prop: "caterpillar", names: ["sâu bướm", "con sâu"], amounts: { weightKg: 0.002 }, groups: { "nơi sống": ["trên cạn"] }, eats: ["leaf"] },
  chrysalis: { prop: "chrysalis", names: ["con nhộng"] },
  bee: { prop: "bee", names: ["con ong", "ong"], amounts: { weightKg: 0.0001 }, counts: { chân: 6 }, groups: FLY, parts: [{ name: "cái vòi", use: "hút mật hoa" }, { name: "đôi cánh", use: "bay về tổ" }] },
  ant: { prop: "ant", names: ["con kiến", "kiến"], amounts: { weightKg: 0.000005 }, counts: { chân: 6 }, groups: LAND },
  snail: { prop: "snail", names: ["ốc sên"], amounts: { weightKg: 0.01, heightCm: 3, speedKmh: 0.05 }, groups: { "nơi sống": ["trên cạn"] }, eats: ["leaf"] },
  worm: { prop: "worm", names: ["con giun", "giun"], amounts: { weightKg: 0.005, lengthCm: 15 }, groups: { "nơi sống": ["trên cạn"] } },
  snake: { prop: "snake", names: ["con rắn"], amounts: { weightKg: 2, lengthCm: 150 }, groups: { "nơi sống": ["trên cạn"], ...MEAT } },
  turtle: { prop: "turtle", names: ["con rùa", "rùa"], amounts: { weightKg: 5, heightCm: 20, speedKmh: 0.5 }, counts: { chân: 4 }, eats: ["leaf"], parts: [{ name: "cái mai", use: "che chở cho rùa" }, { name: "bốn chân", use: "bò chầm chậm" }] },
  cow: { prop: "cow", names: ["con bò", "bò sữa"], amounts: { weightKg: 600, heightCm: 145, speedKmh: 40 }, counts: { chân: 4 }, groups: { ...LAND, ...GRASS }, eats: ["grass"] },
  buffalo: { prop: "buffalo", names: ["con trâu", "trâu"], amounts: { weightKg: 500, heightCm: 135, speedKmh: 45 }, groups: { ...LAND, ...GRASS }, eats: ["grass"] },
  horse: { prop: "horse", names: ["con ngựa", "ngựa"], amounts: { weightKg: 500, heightCm: 160, speedKmh: 70 }, groups: { ...LAND, ...GRASS }, eats: ["grass"] },
  rabbit: { prop: "rabbit", names: ["con thỏ", "thỏ"], amounts: { weightKg: 2, heightCm: 25, speedKmh: 50 }, counts: { chân: 4 }, groups: { ...LAND, ...GRASS }, eats: ["grass", "carrot"], parts: [{ name: "đôi tai dài", use: "nghe thật rõ" }, { name: "chân sau", use: "nhảy thật xa" }] },
  elephant: { prop: "elephant", names: ["con voi", "voi"], amounts: { weightKg: 4000, heightCm: 300, lengthCm: 600, speedKmh: 40 }, counts: { chân: 4 }, groups: { ...LAND, ...GRASS }, eats: ["grass", "leaf"], parts: [{ name: "cái vòi", use: "hút nước và lấy lá cây" }, { name: "đôi tai to", use: "quạt cho mát" }] },
  pig: { prop: "pig", names: ["con lợn", "con heo"], amounts: { weightKg: 150, heightCm: 80, speedKmh: 17 }, counts: { chân: 4 }, groups: LAND, eats: ["corn"] },
  monkey: { prop: "monkey", names: ["con khỉ", "khỉ"], amounts: { weightKg: 8, heightCm: 50 }, groups: { "nơi sống": ["trên cạn"] }, eats: ["banana"], parts: [{ name: "đôi tay", use: "leo trèo và bóc chuối" }, { name: "cái đuôi", use: "giữ thăng bằng" }] },
  tiger: { prop: "tiger", names: ["con hổ", "hổ", "con cọp"], amounts: { weightKg: 200, heightCm: 95, speedKmh: 60 }, counts: { chân: 4 }, groups: { ...LAND, ...MEAT } },
  mouse: { prop: "mouse", names: ["con chuột", "chuột"], amounts: { weightKg: 0.02, heightCm: 4, speedKmh: 12 }, counts: { chân: 4 }, groups: LAND },
  fox: { prop: "fox", names: ["con cáo", "cáo"], amounts: { weightKg: 6, heightCm: 40, speedKmh: 50 }, counts: { chân: 4 }, groups: LAND },
};

export const animals: TopicPack = {
  id: "animals",
  title: "Con vật",
  about: "Voi, cá, thỏ, ong, gà con…",
  scope: {
    vi: "con vật: to nhỏ, nhanh chậm, ăn gì, sống ở đâu, có mấy chân, lớn lên thế nào",
    en: "A curious question about animals: their size, speed, food, homes, body parts, or how they grow",
  },
  hello: "Đây là góc các bạn thú! Bé hỏi Annie về voi, cá hay thỏ nhé.",
  invite: "Bé muốn hỏi gì về các bạn thú nào?",
  components,
  formats: ["compare", "sorting", "food_chain", "labeled_scene", "process_steps", "cycle", "timeline"],
  lessons: {},
  clips,
  loadDesk: () => import("./desk"),
};
