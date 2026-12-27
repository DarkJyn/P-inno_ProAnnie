import * as THREE from "three";
import type { TopicPack } from "@/packs/types";

/** Gói giả cho test: đủ một bài, một trò chơi, một mô hình riêng. */
export const fakePack: TopicPack = {
  id: "gia",
  title: "Gói giả",
  about: "Chỉ dùng cho test.",
  scope: { vi: "quả táo", en: "A curious question about apples" },
  hello: "Đây là góc quả táo!",
  invite: "Bé muốn hỏi gì về quả táo nào?",
  which: "cái nào",
  components: { apple: { prop: "apple", names: ["quả táo", "táo"] }, tree: { prop: "tree", names: ["cái cây"] }, "gia-dolphin": { prop: "gia-dolphin", names: ["cá heo"] } },
  formats: ["compare", "process_steps"],
  lessons: {
    tao: {
      prop: "apple",
      opener: "Mình cùng xem quả táo nhé!",
      segments: ["Cây nở hoa.", "Hoa thành quả táo."],
      plan: { topic: "Quả táo từ đâu ra?", ageBand: "5-6", kind: "process_steps", keyIdea: "Hoa thành quả.", steps: ["Cây nở hoa", "Quả táo lớn lên"], quiz: { question: "Quả táo mọc ở đâu?", kind: "choose", answer: "Cái cây", choices: ["Cái cây", "Đám mây"] } },
      praise: "Đúng rồi! Táo mọc trên cây.",
      hint: "Bé nhìn xem, táo treo ở đâu?",
    },
  },
  games: {
    dem: {
      title: "Đếm táo",
      prop: "apple",
      opener: "Mình cùng đếm táo nào!",
      ending: "Bé đếm giỏi quá!",
      scene: "dem",
      rounds: [
        { question: "Có mấy quả táo?", choices: ["Một", "Hai"], answer: "Một", praise: "Đúng, một quả!", hint: "Bé đếm lại nhé." },
        { question: "Thêm một quả là mấy?", choices: ["Hai", "Ba"], answer: "Hai", praise: "Đúng, hai quả!", hint: "Bé đếm từng quả nhé." },
      ],
    },
  },
  clips: { voice: null, clips: { "Đây là góc quả táo!": "gia.mp3" } },
  loadDesk: () => Promise.resolve({ item: { label: "Góc gói giả", make: () => ({ group: new THREE.Group(), play: () => {} }) } }),
};
