// @vitest-environment node
/** Bài thiếu câu thu sẵn không được mời ở production (Annie đổi giọng giữa bài). Danh sách dưới đây là việc cần thu. */
import { describe, expect, it } from "vitest";
import { lessonsFor, missingClips } from "@/lessons";

describe("tiếng thu sẵn của bài", () => {
  it("liệt kê câu còn thiếu theo bài", () => {
    expect(Object.fromEntries(lessonsFor(false).map((l) => [l.id, missingClips(l)]))).toEqual({
      cat: [],
      house: [],
      star: [
        "Bé đặt dải giấy nằm ngang trước mặt nhé.",
        "Bé vuốt nhẹ cho giấy thẳng ra.",
        "Dải giấy nằm dài như con đường ấy.",
        "Bé uốn một đầu giấy thành vòng nhỏ, luồn đầu ngắn qua vòng.",
        "Giống như mình thắt một cái nút.",
        "Bé giữ vòng tròn, ba mẹ luồn giấy giúp nhé.",
        "Bé kéo nhẹ hai đầu giấy cho nút phẳng lại.",
        "Bé kéo từ từ thôi, giấy mỏng lắm.",
        "Bé lấy ngón tay vuốt cho nút phẳng.",
        "Bé gập đầu giấy ngắn, giấu vào trong nhé.",
        "Đầu ngắn là đầu bé xíu bên này.",
        "Bé gập nó lại như gấp chăn.",
        "Bé cố gắng nhiều quá!",
        "Bé quấn dải giấy dài quanh nút, quấn mãi nhé.",
      ],
    });
  });
  it("production không mời bài còn thiếu tiếng", () => {
    expect(lessonsFor(true).map((l) => l.id)).toEqual(["cat", "house"]);
    for (const l of lessonsFor(true)) expect(missingClips(l)).toEqual([]);
  });
});
