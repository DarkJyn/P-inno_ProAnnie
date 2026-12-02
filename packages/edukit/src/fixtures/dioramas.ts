/**
 * Cảnh mẫu cho Diorama, ít nhất một cảnh cho mỗi địa hình (tiếng Việt, đã rà kiến thức).
 * Dùng cho Thư viện hình (để người lớn xem từng địa hình) và làm ví dụ trong prompt.
 */
export interface DioramaDemo {
  title: string;
  program: string;
}

export const DIORAMA_DEMOS: readonly DioramaDemo[] = [
  {
    title: "Bờ biển: vì sao trời mưa",
    program: `root = Scene("Vì sao trời mưa?", [rain], "rain")
rain = Diorama("coast", [{label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"]}, {label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"]}, {label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"]}, {label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"]}], true, {question: "Mây được tạo từ gì?", answer: "steam"})`,
  },
  {
    title: "Đồng cỏ: ngày và đêm",
    program: `root = Scene("Ngày và đêm", [sky], "sun")
sky = Diorama("meadow", [{label: "Ban ngày trời sáng", picture: "sun", fx: ["day"]}, {label: "Chiều, Mặt Trời lặn", picture: "sunrise", fx: ["sunset"]}, {label: "Đêm có trăng sao", picture: "moon", fx: ["night"]}], true, {question: "Ban đêm bé thấy gì trên trời?", answer: "moon"})`,
  },
  {
    title: "Đồng cỏ: cầu vồng sau mưa",
    program: `root = Scene("Cầu vồng từ đâu ra?", [bow], "rainbow")
bow = Diorama("meadow", [{label: "Trời đổ mưa", picture: "rain", fx: ["rain"]}, {label: "Mưa tạnh, nắng lên", picture: "sun", fx: ["sun_shine"]}, {label: "Cầu vồng hiện ra", picture: "rainbow", fx: ["rainbow"]}], false, {question: "Cầu vồng ở đâu?", answer: "rainbow"})`,
  },
  {
    title: "Đồng cỏ: trời giông",
    program: `root = Scene("Trời sắp có giông", [storm], "thunder")
storm = Diorama("meadow", [{label: "Gió thổi mạnh", picture: "wind", fx: ["wind"]}, {label: "Mây đen kéo tới", picture: "cloud", fx: ["cloud_dark"]}, {label: "Chớp lóe sáng", picture: "lightning", fx: ["lightning"]}, {label: "Mưa rào đổ xuống", picture: "rain", fx: ["rain"]}])`,
  },
  {
    title: "Vườn: hạt lớn thành cây",
    program: `root = Scene("Hạt lớn thành cây", [grow], "sprout")
grow = Diorama("garden", [{label: "Gieo hạt xuống đất", picture: "seed", fx: ["seed"]}, {label: "Mưa tưới cho hạt", picture: "water-drop", fx: ["rain"]}, {label: "Hạt nảy mầm", picture: "sprout", fx: ["sprout"]}, {label: "Cây lớn lên", picture: "tree", fx: ["sun_shine", "grow"]}], false, {question: "Bộ phận nào hút nước?", answer: "root"})`,
  },
  {
    title: "Vườn: cây ra hoa kết quả",
    program: `root = Scene("Cây ra hoa, kết quả", [life], "flower")
life = Diorama("garden", [{label: "Cây con lớn lên", picture: "sprout", fx: ["grow"]}, {label: "Cây nở hoa", picture: "flower", fx: ["bloom"]}, {label: "Hoa thành quả", picture: "apple", fx: ["fruit"]}, {label: "Mùa thu lá rụng", picture: "leaf", fx: ["leaves_fall"]}], true, {question: "Quả ở đâu trên cây?", answer: "fruit"})`,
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
space = Diorama("space", [{label: "Trái Đất tự quay", picture: "earth", fx: ["earth_spin"]}, {label: "Trái Đất quay quanh Mặt Trời", picture: "sun", fx: ["earth_orbit"]}, {label: "Mặt Trăng quay quanh Trái Đất", picture: "moon", fx: ["moon_orbit"]}], true, {question: "Cái gì chiếu sáng Trái Đất?", answer: "sun"})`,
  },
];
