/** Gói "Thiên nhiên": bài soạn sẵn. Mọi câu ở đây được thu tiếng trước. */
import type { VisualPlan } from "@proannie/contracts";
import type { PackLesson, TopicPack } from "../types";
import clips from "./clips.json";

const script = (prop: string, topic: string, keyIdea: string, kind: VisualPlan["kind"], opener: string, beats: [step: string, say: string][], quiz: { question: string; answer: string; choices: string[] }, praise: string, hint: string): PackLesson => ({
  prop,
  opener,
  segments: beats.map((b) => b[1]),
  plan: { topic, ageBand: "5-6", kind, keyIdea, steps: beats.map((b) => b[0]), quiz: { ...quiz, kind: "choose" } },
  praise,
  hint,
});

export const nature: TopicPack = {
  id: "nature",
  title: "Thiên nhiên",
  about: "Mưa, cầu vồng, ngày đêm, cây lớn lên…",
  scope: {
    vi: "mưa, mây, gió, tuyết, sấm sét, cầu vồng, ngày đêm, Mặt Trời, Mặt Trăng, mùa, cây và hoa, sông biển",
    en: "A curious question about nature: weather, sky, sun, moon, stars, day and night, seasons, sea, rivers, sand, plants, leaves, flowers",
  },
  hello: "Đây là góc trời đất! Bé chạm đám mây để xem mưa, tuyết và cầu vồng nhé.",
  invite: "Bé muốn hỏi gì về trời, mây và cây nào?",
  which: "cái nào",
  sceneHints: "Mặt Trời, biển, hơi nước, đám mây, mây đen, mưa, tuyết, tia chớp, cầu vồng, gió, sông, ban đêm, Mặt Trăng, Trái Đất, hạt giống, rễ cây, cây, bông hoa, quả, lá rụng",
  formats: ["compare", "sorting", "labeled_scene", "process_steps", "cycle", "timeline"],
  components: {
    sun: { prop: "sun", names: ["mặt trời", "ông mặt trời"] },
    moon: { prop: "moon", names: ["mặt trăng", "ông trăng"] },
    earth: { prop: "earth", names: ["trái đất"] },
    cloud: { prop: "cloud", names: ["đám mây"] },
    rain: { prop: "rain", names: ["cơn mưa"] },
    snow: { prop: "snow", names: ["tuyết"] },
    rainbow: { prop: "rainbow", names: ["cầu vồng"] },
    mountain: { prop: "mountain", names: ["ngọn núi"] },
    sea: { prop: "sea", names: ["biển"] },
    seed: { prop: "seed", names: ["hạt giống"] },
    sprout: { prop: "sprout", names: ["mầm cây"] },
    plant: { prop: "plant", names: ["cây con"] },
    tree: { prop: "tree", names: ["cái cây", "cây to"], amounts: { heightCm: 700 }, stages: ["seed", "sprout", "plant", "tree"] },
    flower: { prop: "flower", names: ["bông hoa"], amounts: { heightCm: 35 } },
    sunflower: { prop: "sunflower", names: ["hoa hướng dương"], amounts: { heightCm: 160 } },
    leaf: { prop: "leaf", names: ["chiếc lá"] },
    grass: { prop: "grass", names: ["bãi cỏ"], amounts: { heightCm: 15 } },
  },
  lessons: {
    mua: script("rain", "Vì sao trời mưa?", "Nước bay lên thành mây rồi rơi xuống thành mưa.", "cycle", "Mình cùng xem nước đi du lịch nhé!", [
      ["Mặt Trời chiếu nắng xuống biển", "Mặt Trời chiếu nắng, làm nước biển ấm lên."],
      ["Hơi nước bay lên cao", "Nước hóa thành hơi, bay lên tít trên cao."],
      ["Hơi nước tụ thành mây", "Trên cao rất lạnh. Hơi nước gom lại thành đám mây."],
      ["Mây nặng, mưa rơi xuống", "Mây nặng quá rồi. Thế là mưa rơi lộp độp!"],
    ], { question: "Mưa rơi từ đâu xuống?", answer: "Đám mây", choices: ["Đám mây", "Mặt Trời", "Biển"] }, "Đúng rồi! Mưa rơi từ đám mây xuống đấy.", "Gần đúng rồi! Bé nhìn lên cao xem, cái gì nặng quá nên nước rơi xuống?"),
    ngaydem: script("sun", "Vì sao có ngày và đêm?", "Trái Đất tự quay nên có ngày và đêm.", "cycle", "Trái Đất của mình biết quay tròn đấy, bé xem nhé!", [
      ["Mặt Trời chiếu sáng Trái Đất", "Mặt Trời chiếu sáng một nửa Trái Đất."],
      ["Trái Đất tự quay tròn", "Trái Đất tự quay tròn, chậm thật chậm."],
      ["Phía có nắng là ban ngày, phía khuất là ban đêm", "Phía có nắng là ban ngày. Phía bị khuất thì tối, là ban đêm."],
    ], { question: "Cái gì chiếu sáng cho ban ngày?", answer: "Mặt Trời", choices: ["Mặt Trời", "Mặt Trăng"] }, "Đúng rồi! Mặt Trời cho mình ánh sáng ban ngày.", "Gần đúng rồi! Bé tìm xem, cái gì sáng nhất và nóng nhất nào?"),
    cauvong: script("rainbow", "Vì sao có cầu vồng?", "Nắng đi qua giọt mưa thì hiện ra nhiều màu.", "process_steps", "Cầu vồng đẹp lắm, mình cùng xem nhé!", [
      ["Trời đổ mưa", "Trời vừa đổ mưa. Trong không khí còn nhiều giọt nước bé xíu."],
      ["Mặt Trời chiếu nắng", "Mặt Trời ló ra, chiếu nắng qua những giọt nước."],
      ["Cầu vồng hiện ra", "Giọt nước tách nắng ra nhiều màu. Cầu vồng hiện ra rồi!"],
    ], { question: "Cái gì có nhiều màu trên bầu trời?", answer: "Cầu vồng", choices: ["Cầu vồng", "Đám mây"] }, "Đúng rồi! Cầu vồng có thật nhiều màu.", "Gần đúng rồi! Bé tìm cái cong cong, nhiều màu trên trời nhé."),
    cay: script("sprout", "Cây lớn lên như thế nào?", "Hạt nảy mầm, mọc rễ rồi lớn thành cây.", "process_steps", "Mình cùng xem một hạt giống bé xíu nhé!", [
      ["Hạt nằm trong đất", "Hạt giống nằm ngủ trong lòng đất."],
      ["Hạt nảy mầm, mọc rễ", "Hạt uống nước rồi nảy mầm. Rễ mọc xuống dưới."],
      ["Cây lớn lên", "Có nước và có nắng, cây lớn lên từng ngày."],
      ["Cây nở hoa", "Rồi cây nở một bông hoa thật xinh!"],
    ], { question: "Cái gì hút nước cho cây?", answer: "Rễ cây", choices: ["Rễ cây", "Bông hoa"] }, "Đúng rồi! Rễ cây hút nước từ trong đất.", "Gần đúng rồi! Bé nhìn xuống dưới đất xem, cây uống nước bằng gì?"),
    tuyet: script("snow", "Tuyết từ đâu ra?", "Trời rất lạnh thì nước trong mây đóng băng thành tuyết.", "process_steps", "Tuyết trắng và lạnh lắm, bé xem nhé!", [
      ["Hơi nước tụ thành mây", "Hơi nước bay lên cao, gom lại thành mây."],
      ["Trời rất lạnh, tuyết rơi", "Trời rất lạnh, nước trong mây đóng băng. Thế là tuyết rơi nhè nhẹ!"],
    ], { question: "Tuyết rơi từ đâu xuống?", answer: "Đám mây", choices: ["Đám mây", "Cái cây"] }, "Đúng rồi! Tuyết rơi từ đám mây xuống.", "Gần đúng rồi! Bé nhìn lên trời xem, tuyết bay từ đâu ra?"),
    sam: script("lightning", "Vì sao có sấm sét?", "Trong mây có điện, điện phóng ra thành tia chớp.", "process_steps", "Tiếng ầm ầm ấy là sấm đấy, bé xem nhé!", [
      ["Mây đen kéo tới", "Mây đen to đùng kéo tới. Trong mây có điện."],
      ["Chớp lóe sáng", "Điện phóng ra, thành tia chớp lóe sáng. Rồi mình nghe tiếng sấm: ầm!"],
      ["Mưa rơi xuống", "Sau đó mưa rơi. Lúc có sấm, bé ở trong nhà cùng ba mẹ nhé."],
    ], { question: "Tia chớp lóe ra từ đâu?", answer: "Đám mây", choices: ["Đám mây", "Cái cây"] }, "Đúng rồi! Tia chớp lóe ra từ đám mây.", "Gần đúng rồi! Bé nhìn lên cao xem, cái gì đen đen trên trời?"),
  },
  clips,
  loadDesk: () => import("./desk"),
};
