import { describe, expect, it } from "vitest";
import { PICTURE_KEYS } from "../src/pictures/keys";
import { propOf } from "../src/stage";
import { labelOf } from "../src/stage/vocab";

describe("từ điển tiếng Việt", () => {
  it("mọi khóa hình đều có tên, và tên đó tra ngược ra đúng khóa", () => {
    for (const key of PICTURE_KEYS) {
      expect(labelOf(key), key).not.toBe(key);
      expect(propOf(labelOf(key)), key).toBe(key);
    }
  });

  it.each([
    ["con vịt", "duck"], ["con voi", "elephant"], ["con kiến", "ant"], ["Cá voi", "whale"], ["con gà con", "chick"],
    ["quả cam", "orange"], ["bà ngoại", "grandma"], ["ông mặt trời", "sun"], ["cây xương rồng", "cactus"], ["cá", "fish"],
    ["cây", "tree"], ["sao", "star"], ["apple", "apple"], ["Thỏ ăn cỏ", "rabbit"],
  ])("%s → %s", (text, key) => expect(propOf(text)).toBe(key));

  it.each(["vì sao", "Vì sao lại thế?", "màu cam", "cam", "con bọ bò", "kiến thức", "con cá sấu", "hoa quả", "bà ba", "tìm kim", "tất cả", ""])(
    "từ dễ nhầm: %j không ra hình",
    (text) => expect(propOf(text)).toBeNull(),
  );
});
