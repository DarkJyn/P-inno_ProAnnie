/** Các câu dùng chung cho mọi bài. Tên khoá = tình huống trong LessonPlayer. */
export const COMMON = {
  hello: "Chào bé! Annie là bạn máy biết nói. Làm xong bước nào, bé chạm vào màn hình nhé.",
  waiting: "Annie chờ bé nhé. Xong thì bé chạm vào màn hình!",
  /** Bản nói khi Annie nghe được bé (mic mở). */
  helloTalk: "Chào bé! Annie là bạn máy biết nói. Làm xong bước nào, bé nói: xong rồi, hoặc chạm vào màn hình nhé.",
  waitingTalk: "Annie chờ bé nhé. Xong thì bé nói: xong rồi!",
  callAdult: "Bé gọi ba mẹ làm cùng nhé?",
  sleeping: "Annie nghỉ một chút. Bé chạm vào Annie để làm tiếp nhé.",
  welcomeBack: "Annie đây rồi! Mình làm tiếp nhé.",
  bye: "Tạm biệt bé! Hẹn gặp lại nhé.",
  share: "Bé khoe với ba mẹ nhé!",
} as const satisfies Record<string, string>;
