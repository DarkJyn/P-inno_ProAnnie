/** Các câu dùng chung cho mọi bài. Tên khoá = tình huống trong LessonPlayer. */
export const COMMON = {
  hello: "Chào bé! Annie là bạn máy biết nói.",
  waiting: "Annie chờ bé nhé. Xong thì bé chạm ngôi sao!",
  watchAgain: "Mình xem Annie làm lại, chậm thôi nhé.",
  callAdult: "Bé gọi ba mẹ làm cùng nhé?",
  sleeping: "Annie nghỉ một chút. Bé chạm vào Annie để làm tiếp nhé.",
  welcomeBack: "Annie đây rồi! Mình làm tiếp nhé.",
  bye: "Tạm biệt bé! Hẹn gặp lại nhé.",
  share: "Bé khoe với ba mẹ nhé!",
} as const satisfies Record<string, string>;
