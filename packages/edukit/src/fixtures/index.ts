import type { VisualKind } from "@proannie/contracts";

/**
 * Một chương trình OpenUI Lang mẫu cho mỗi `VisualKind` (tiếng Việt, đã rà kiến thức).
 * Dùng cho mock Illustrator, Gallery và làm ví dụ trong prompt.
 * Quy ước: dòng đầu luôn là `root = Scene(...)`; Quiz đặt cuối.
 */
export const edukitFixtures: Record<VisualKind, string> = {
  counting: `root = Scene("Cùng đếm quả táo", [count, quiz], "apple")
count = CountingObjects("apple", [3, 2], "+", "3 quả thêm 2 quả", false)
quiz = Quiz("Có tất cả mấy quả táo?", ["4", "5", "6"], "5", "count", "apple")`,

  number_line: `root = Scene("Ếch nhảy: 5 + 3", [line, quiz], "frog")
line = NumberLine(0, 10, 5, 3, "5 + 3")
quiz = Quiz("Ếch dừng ở số mấy?", ["7", "8", "9"], "8", "count", "frog")`,

  part_whole: `root = Scene("Còn lại mấy cái kẹo?", [bond, quiz], "candy")
bond = PartWhole(5, [2, "?"], "candy", "5 kẹo, cho bạn 2")
quiz = Quiz("Bé còn mấy cái kẹo?", ["2", "3", "4"], "3", "count", "candy")`,

  equal_groups: `root = Scene("Mỗi đĩa 2 quả cam", [groups, quiz], "orange")
groups = EqualGroups(3, 2, "orange", "multiply", false, "3 đĩa cam")
quiz = Quiz("2 × 3 bằng mấy?", ["5", "6", "8"], "6", "count", "orange")`,

  fraction: `root = Scene("Một nửa cái bánh", [half, quiz], "pizza")
half = FractionBar(2, 1, "circle", "Chia đôi bằng nhau", "pizza")
quiz = Quiz("Bánh chia làm mấy phần?", ["2", "3", "4"], "2", "count", "pizza")`,

  process_steps: `root = Scene("Hạt lớn thành cây", [steps, quiz], "sprout")
steps = ProcessSteps([{label: "Gieo hạt xuống đất", picture: "seed"}, {label: "Tưới nước", picture: "water-drop"}, {label: "Hạt nảy mầm", picture: "sprout"}, {label: "Cây lớn lên", picture: "tree"}])
quiz = Quiz("Cây cần gì để lớn?", [{label: "Nước", picture: "water-drop"}, {label: "Kẹo", picture: "candy"}, {label: "Đồ chơi", picture: "ball"}], "Nước", "choose")`,

  cycle: `root = Scene("Vì sao trời mưa?", [cycle, quiz], "rain")
cycle = Cycle([{label: "Mặt Trời sưởi ấm nước", picture: "sun"}, {label: "Hơi nước bay lên", picture: "steam"}, {label: "Hơi nước gặp lạnh thành mây", picture: "cloud"}, {label: "Mây nặng, mưa rơi", picture: "rain"}], "sea")
quiz = Quiz("Mây được tạo từ gì?", [{label: "Hơi nước", picture: "steam"}, {label: "Khói", picture: "fire"}, {label: "Bông", picture: "cloud"}], "Hơi nước", "choose")`,

  labeled_scene: `root = Scene("Các bộ phận của cây", [tree, quiz], "tree")
tree = LabeledScene("tree", [{label: "Rễ", picture: "root", at: "bottom"}, {label: "Thân cây", picture: "wood", at: "bottom-left"}, {label: "Lá", picture: "leaf", at: "top-right"}, {label: "Hoa", picture: "flower", at: "top-left"}, {label: "Quả", picture: "apple", at: "right"}])
quiz = Quiz("Bộ phận nào hút nước?", [{label: "Rễ", picture: "root"}, {label: "Lá", picture: "leaf"}, {label: "Hoa", picture: "flower"}], "Rễ", "choose")`,

  compare: `root = Scene("Vật nào nổi, vật nào chìm?", [cmp, quiz], "sea")
cmp = Compare({label: "Chiếc lá nổi", picture: "leaf", size: "lg", badge: "arrow-up"}, {label: "Hòn đá chìm", picture: "stone", size: "lg", badge: "arrow-down"}, "vs")
quiz = Quiz("Hòn đá thả xuống nước thì sao?", [{label: "Chìm", picture: "arrow-down"}, {label: "Nổi", picture: "arrow-up"}], "Chìm", "choose", "stone")`,

  timeline: `root = Scene("Bé lớn lên thế nào?", [time, quiz], "baby")
time = Timeline([{label: "Em bé", picture: "baby"}, {label: "Bé đi học", picture: "backpack"}, {label: "Người lớn", picture: "adult"}, {label: "Ông bà", picture: "grandpa"}])
quiz = Quiz("Ai nhiều tuổi nhất?", [{label: "Em bé", picture: "baby"}, {label: "Người lớn", picture: "adult"}, {label: "Ông bà", picture: "grandpa"}], "Ông bà", "choose")`,

  clock: `root = Scene("Bé thức dậy lúc 7 giờ", [clock, quiz], "clock")
clock = ClockFace(7, 0, "Bé thức dậy", false)
quiz = Quiz("Kim dài chỉ số mấy?", ["6", "7", "12"], "12", "count", "clock")`,

  shapes: `root = Scene("Hình tròn, vuông, tam giác", [shapes, quiz], "star")
shapes = ShapeSet([{shape: "circle", label: "Hình tròn", color: 1}, {shape: "square", label: "Hình vuông", color: 2}, {shape: "triangle", label: "Hình tam giác", color: 3}, {shape: "rectangle", label: "Hình chữ nhật", color: 4, picture: "book"}])
quiz = Quiz("Hình nào có 3 cạnh?", [{label: "Hình tròn", picture: "circle"}, {label: "Hình vuông", picture: "square"}, {label: "Hình tam giác", picture: "triangle"}], "Hình tam giác", "choose")`,
};
