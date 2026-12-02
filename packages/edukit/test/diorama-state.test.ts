// @vitest-environment node
import { describe, expect, it } from "vitest";
import { quizOptions, sceneAt } from "../src/diorama/state";
import { DIORAMA_FX, DIORAMA_PLACES, DIORAMA_TARGETS, resolveFx, resolvePlace, resolveTarget } from "../src/diorama/vocab";

const RAIN = [
  { label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"] },
  { label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"] },
  { label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"] },
  { label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"] },
];

describe("sceneAt", () => {
  it("cộng dồn các bước trước", () => {
    expect(sceneAt("coast", RAIN, 3)).toEqual({
      place: "coast",
      step: 3,
      active: ["cloud_form"],
      settled: ["sun_shine", "evaporate"],
      standee: null,
    });
  });

  it("cùng nhóm thì thay nhau: mây xám thay mây trắng", () => {
    const s = sceneAt("coast", RAIN, 4);
    expect(s.active).toEqual(["cloud_dark", "rain"]);
    expect(s.settled).toEqual(["sun_shine", "evaporate"]);
  });

  it("mưa mà chưa có mây thì mây tự có", () => {
    expect(sceneAt("coast", [{ fx: ["rain"] }], 1).settled).toEqual(["cloud_form"]);
  });

  it("khóa lạ: địa hình về mặc định, hiệu ứng bị bỏ, bước hiện tấm đứng", () => {
    const s = sceneAt("mars", [{ picture: "frog", fx: ["teleport"] }], 1);
    expect(s).toEqual({ place: "coast", step: 1, active: [], settled: [], standee: "frog" });
  });

  it("fx là chuỗi, viết hoa, gạch nối", () => {
    expect(sceneAt("coast", [{ fx: "Sun-Shine" }], 1).active).toEqual(["sun_shine"]);
  });

  it("n ngoài phạm vi và steps thiếu", () => {
    expect(sceneAt("coast", RAIN, 9).step).toBe(4);
    expect(sceneAt("coast", RAIN, -2).step).toBe(0);
    expect(sceneAt("coast", undefined, 1)).toEqual({ place: "coast", step: 0, active: [], settled: [], standee: null });
    expect(sceneAt("coast", [{ label: "Hơi" } as never, null as never], 2).step).toBe(2);
  });

  it("bước 0: chưa có gì diễn", () => {
    expect(sceneAt("coast", RAIN, 0)).toEqual({ place: "coast", step: 0, active: [], settled: [], standee: null });
  });
});

describe("vocab", () => {
  it("giai đoạn 1: coast và đúng 5 hiệu ứng, mọi hiệu ứng chạy được ở coast", () => {
    expect([...DIORAMA_PLACES]).toEqual(["coast"]);
    expect(Object.keys(DIORAMA_FX).sort()).toEqual(["cloud_dark", "cloud_form", "evaporate", "rain", "sun_shine"]);
    for (const def of Object.values(DIORAMA_FX)) expect(def.places).toContain("coast");
  });

  it("resolvePlace / resolveFx khoan dung", () => {
    expect(resolvePlace(" Coast ")).toBe("coast");
    expect(resolvePlace(42)).toBe("coast");
    expect(resolveFx(["rain", "RAIN", "nope", 3, null], "coast")).toEqual(["rain"]);
    expect(resolveFx(undefined, "coast")).toEqual([]);
  });
});

describe("câu đố chạm vào vật trong cảnh", () => {
  it("resolveTarget khoan dung, khóa lạ → null", () => {
    expect(resolveTarget(" Cloud ", "coast")).toBe("cloud");
    expect(resolveTarget("dragon", "coast")).toBeNull();
    expect(resolveTarget(undefined, "coast")).toBeNull();
  });

  it("mọi vật chạm được có tên tiếng Việt và hình cho bản 2D", () => {
    for (const t of Object.values(DIORAMA_TARGETS)) {
      expect(t.label.trim().split(/\s+/).length).toBeLessThanOrEqual(3);
      expect(t.picture).not.toBe("");
    }
  });

  it("ở bước cuối: đáp án + tối đa 3 vật khác, theo thứ tự cố định", () => {
    expect(quizOptions(sceneAt("coast", RAIN, 4), "steam")).toEqual(["sun", "sea", "steam", "cloud"]);
    expect(quizOptions(sceneAt("coast", RAIN, 4), "rain")).toEqual(["sun", "sea", "steam", "rain"]);
  });

  it("vật là đáp án chưa xuất hiện trong cảnh thì chưa hỏi được", () => {
    expect(quizOptions(sceneAt("coast", RAIN, 1), "cloud")).toEqual([]);
  });

  it("mây xám vẫn là đám mây", () => {
    expect(quizOptions(sceneAt("coast", RAIN, 4), "cloud")).toContain("cloud");
  });

  it("đáp án lạ → không có câu đố", () => {
    expect(quizOptions(sceneAt("coast", RAIN, 4), "dragon")).toEqual([]);
  });
});
