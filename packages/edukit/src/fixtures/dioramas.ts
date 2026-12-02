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
