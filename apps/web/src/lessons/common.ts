/** Các câu dùng chung cho mọi bài. Tên khoá = tình huống trong LessonPlayer. */
export const COMMON = {
  hello: "Chào bé! Annie là bạn máy biết nói. Làm xong bước nào, bé bấm chuông nhé.",
  waiting: "Annie chờ bé nhé. Xong thì bé bấm chuông nhé!",
  /** Bản nói khi Annie nghe được bé (mic mở). */
  helloTalk: "Chào bé! Annie là bạn máy biết nói. Làm xong bước nào, bé nói: xong rồi, hoặc bấm chuông nhé.",
  waitingTalk: "Annie chờ bé nhé. Xong thì bé nói: xong rồi!",
  callAdult: "Bé gọi ba mẹ làm cùng nhé?",
  sleeping: "Annie nghỉ một chút. Bé chạm vào Annie để làm tiếp nhé.",
  welcomeBack: "Annie đây rồi! Mình làm tiếp nhé.",
  bye: "Tạm biệt bé! Hẹn gặp lại nhé.",
  share: "Bé khoe với ba mẹ nhé!",
} as const satisfies Record<string, string>;

/** Lời dặn ở màn trò chuyện (lỗi, không mic). Bé chưa biết đọc nên cần tiếng thu sẵn. */
export const GUIDES = {
  noMic: "Bé chạm một món trên bàn để hỏi nhé!",
  micDenied: "Mic chưa mở được. Bé chạm một món trên bàn nhé!",
  offline: "Mất kết nối rồi. Bé chạm vào cốc để thử lại nhé!",
  trouble: "Annie hơi trục trặc. Bé chạm vào cốc thử lại nhé!",
} as const satisfies Record<string, string>;
