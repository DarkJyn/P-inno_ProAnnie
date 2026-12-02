/**
 * Cảnh mẫu cho Diorama, ít nhất một cảnh cho mỗi địa hình (tiếng Việt, đã rà kiến thức).
 * Dùng cho Thư viện hình (để người lớn xem từng địa hình) và làm ví dụ trong prompt.
 * Phần lớn ở dạng rút gọn (chỉ khóa) như AI sẽ viết; hai cảnh ao giữ dạng đầy đủ để dạng này luôn được kiểm.
 */
export interface DioramaDemo {
  title: string;
  program: string;
}

export const DIORAMA_DEMOS: readonly DioramaDemo[] = [
  {
    title: "Bờ biển: vì sao trời mưa",
    program: `root = Scene("Vì sao trời mưa?", [rain], "rain")
rain = Diorama("coast", [["sun_shine"], ["evaporate"], ["cloud_form"], ["cloud_dark", "rain"]], true, "steam")`,
  },
  {
    title: "Đồng cỏ: ngày và đêm",
    program: `root = Scene("Ngày và đêm", [sky], "sun")
sky = Diorama("meadow", [["day"], ["sunset"], ["night"]], true, "moon")`,
  },
  {
    title: "Đồng cỏ: cầu vồng sau mưa",
    program: `root = Scene("Cầu vồng từ đâu ra?", [bow], "rainbow")
bow = Diorama("meadow", [["rain"], ["sun_shine"], ["rainbow"]], false, "rainbow")`,
  },
  {
    title: "Đồng cỏ: trời giông",
    program: `root = Scene("Trời sắp có giông", [storm], "thunder")
storm = Diorama("meadow", [["wind"], ["cloud_dark"], ["lightning"], ["rain"]])`,
  },
  {
    title: "Vườn: hạt lớn thành cây",
    program: `root = Scene("Hạt lớn thành cây", [grow], "sprout")
grow = Diorama("garden", [["seed"], ["rain"], ["sprout"], ["grow", "sun_shine"]], false, "root")`,
  },
  {
    title: "Vườn: cây ra hoa kết quả",
    program: `root = Scene("Cây ra hoa, kết quả", [life], "flower")
life = Diorama("garden", [["grow"], ["bloom"], ["fruit"], ["leaves_fall"]], true, "fruit")`,
  },
  {
    title: "Ao: vòng đời của ếch",
    program: `root = Scene("Vòng đời của ếch", [frog], "frog")
frog = Diorama("pond", [{label: "Trứng ếch nổi trên nước", picture: "egg", fx: ["float"]}, {label: "Nòng nọc bơi", picture: "tadpole", fx: ["swim"]}, {label: "Ếch con lên bờ", picture: "frog"}], true)`,
  },
  {
    title: "Ao: vật nổi, vật chìm",
    program: `root = Scene("Vật nào nổi, vật nào chìm?", [sink], "sea")
sink = Diorama("pond", [{label: "Chiếc lá nổi", picture: "leaf", fx: ["float"]}, {label: "Hòn đá chìm", picture: "stone", fx: ["sink"]}])`,
  },
  {
    title: "Không gian: vì sao có ngày và đêm",
    program: `root = Scene("Vì sao có ngày và đêm?", [space], "earth")
space = Diorama("space", [["earth_spin"], ["earth_orbit"], ["moon_orbit"]], true, "sun")`,
  },
];

/**
 * Hình mẫu của kind `cycle` / `process_steps` (mock mode, và hình dự phòng khi kế hoạch có dưới 2 bước).
 * Ở dạng ĐẦY ĐỦ có chủ ý: hình này hiện ra cho những kế hoạch KHÁC chủ đề, nên nó phải tự mang nhãn và câu hỏi
 * của mình. Nếu rút gọn, nó sẽ mượn câu hỏi của kế hoạch nhưng giữ đáp án của mình (hỏi về ếch, đáp án là hơi nước).
 */
export const DIORAMA_FIXTURES = {
  cycle: `root = Scene("Vì sao trời mưa?", [rain], "rain")
rain = Diorama("coast", [{label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"]}, {label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"]}, {label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"]}, {label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"]}], true, {question: "Mây được tạo từ gì?", answer: "steam"})`,
  process_steps: `root = Scene("Hạt lớn thành cây", [grow], "sprout")
grow = Diorama("garden", [{label: "Gieo hạt xuống đất", picture: "seed", fx: ["seed"]}, {label: "Mưa tưới cho hạt", picture: "water-drop", fx: ["rain"]}, {label: "Hạt nảy mầm", picture: "sprout", fx: ["sprout"]}, {label: "Cây lớn lên", picture: "tree", fx: ["sun_shine", "grow"]}], false, {question: "Bộ phận nào hút nước?", answer: "root"})`,
} as const;
