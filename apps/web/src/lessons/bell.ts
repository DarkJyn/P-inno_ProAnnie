/** Lúc nào chuông trên bàn nên nhảy lên: khi Annie nói tới nó (bé chưa biết chữ học đồ vật qua lời). */
import { COMMON } from "./common";

/** Ước lượng tốc độ nói của Annie, để chuông nhảy đúng lúc câu nói tới chữ "chuông". */
const MS_PER_CHAR = 65;

/** Số mili giây sau khi câu bắt đầu; null = câu này không nhắc việc làm xong. */
export function bellCueMs(line: string): number | null {
  if (line.startsWith(COMMON.waitingTalk)) return 0;
  const spoken = [COMMON.hello, COMMON.helloTalk, COMMON.waiting].some((l) => line.startsWith(l));
  return spoken ? Math.max(0, line.indexOf("chuông")) * MS_PER_CHAR : null;
}
