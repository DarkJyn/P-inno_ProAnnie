// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PICTURE_KEYS, canonicalPictureKey, guessPicture, normalizePictureKey } from "../src/pictures/keys";
import * as pictures from "../src/pictures";
import { DIORAMA_FX } from "../src/diorama/vocab";

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

describe("pictures/keys (thuần, không React)", () => {
  it("không import React hay file tranh", () => {
    for (const f of ["../src/pictures/keys.ts", "../src/diorama/state.ts", "../src/diorama/vocab.ts"]) {
      const src = read(f);
      expect(src, f).not.toMatch(/from "react|\.\/art|from "\.\.\/pictures"/);
    }
  });

  it("khóa chuẩn: bí danh, số nhiều, khóa lạ", () => {
    expect(canonicalPictureKey("Water Drop")).toBe("water-drop");
    expect(canonicalPictureKey("vapour")).toBe("steam");
    expect(canonicalPictureKey("apples")).toBe("apple");
    expect(canonicalPictureKey("xyz-unknown")).toBeNull();
    expect(canonicalPictureKey("")).toBeNull();
  });

  it("index vẫn xuất các tên cũ và cùng dữ liệu", () => {
    expect(pictures.PICTURE_KEYS).toBe(PICTURE_KEYS);
    expect(pictures.normalizePictureKey).toBe(normalizePictureKey);
    expect(pictures.isKnownPicture("frog")).toBe(true);
    expect(pictures.resolvePicture("vapour")).toBe("svg:steam");
  });

  it("đoán hình từ một câu tiếng Việt", () => {
    expect(guessPicture("Hơi nước bay lên")).toBe("steam");
    expect(guessPicture("Mây nặng, mưa rơi")).toBe("cloud");
    expect(guessPicture("Nòng nọc bơi")).toBe("tadpole");
    expect(guessPicture("Chuyện gì đó rất lạ")).toBeNull();
  });

  it("từ một chữ dễ nhầm nghĩa không được đoán thành hình", () => {
    expect(guessPicture("Vì sao trời mưa?")).toBe("rain");
    expect(guessPicture("Hạt mưa rơi xuống")).toBe("rain");
    expect(guessPicture("Hít thở sâu")).toBeNull();
    expect(guessPicture("Bóng đèn sáng lên")).toBeNull();
    expect(guessPicture("Bánh xe lăn")).toBeNull();
    expect(guessPicture("Làm sao để ngủ ngon")).toBeNull();
    // cụm hai chữ rõ nghĩa thì vẫn đoán
    expect(guessPicture("Gieo hạt giống")).toBe("seed");
    expect(guessPicture("Sâu bướm ăn lá")).toBe("caterpillar");
    expect(guessPicture("Ngôi sao sáng")).toBe("star");
  });
});

describe("mỗi hiệu ứng Diorama có hình và nhãn mặc định", () => {
  it.each(Object.entries(DIORAMA_FX))("%s", (_k, d) => {
    expect(PICTURE_KEYS).toContain(d.picture);
    expect(d.label.trim().split(/\s+/).length).toBeGreaterThanOrEqual(2);
    expect(d.label.trim().split(/\s+/).length).toBeLessThanOrEqual(6);
  });
});
