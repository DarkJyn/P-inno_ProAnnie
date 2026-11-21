/** Câu hỏi gợi ý của Studio, gom theo chủ đề; mọi câu đều có kịch bản ở chế độ mẫu. */
export interface StudioSuggestion {
  q: string;
  pic: string;
}

export interface SuggestionGroup {
  id: "math" | "nature" | "shape";
  label: string;
  pic: string;
  items: StudioSuggestion[];
}

export const SUGGESTION_GROUPS: SuggestionGroup[] = [
  {
    id: "math",
    label: "Toán",
    pic: "plus",
    items: [
      { q: "3 cộng 4 bằng mấy?", pic: "apple" },
      { q: "9 trừ 4 bằng mấy?", pic: "frog" },
      { q: "Chia đều 6 cái kẹo cho 2 bạn", pic: "candy" },
      { q: "Một nửa là gì?", pic: "cake" },
    ],
  },
  {
    id: "nature",
    label: "Tự nhiên",
    pic: "sprout",
    items: [
      { q: "Vì sao trời mưa?", pic: "rain" },
      { q: "Con ếch lớn lên thế nào?", pic: "tadpole" },
      { q: "Cây lớn lên như thế nào?", pic: "sprout" },
      { q: "Cầu vồng có từ đâu?", pic: "rainbow" },
    ],
  },
  {
    id: "shape",
    label: "Hình & giờ",
    pic: "triangle",
    items: [
      { q: "Xem đồng hồ thế nào?", pic: "clock" },
      { q: "Hình tam giác có mấy cạnh?", pic: "triangle" },
      { q: "Số nào lớn hơn, 5 hay 3?", pic: "stone" },
    ],
  },
];
