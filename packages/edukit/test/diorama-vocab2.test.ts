// @vitest-environment node
import { describe, expect, it } from "vitest";
import { quizOptions, sceneAt } from "../src/diorama/state";
import { DEFAULT_PLACE, DIORAMA_FX, DIORAMA_PLACES, DIORAMA_TARGETS, PLACE_HINTS, resolveFx, resolvePlace } from "../src/diorama/vocab";
import { isKnownPicture } from "../src/pictures";

describe("từ vựng Diorama đầy đủ (giai đoạn 2)", () => {
  it("5 địa hình, mặc định là đồng cỏ", () => {
    expect([...DIORAMA_PLACES]).toEqual(["coast", "meadow", "garden", "pond", "space"]);
    expect(DEFAULT_PLACE).toBe("meadow");
    expect(resolvePlace("mars")).toBe("meadow");
    for (const p of DIORAMA_PLACES) expect(PLACE_HINTS[p]).not.toBe("");
  });

  it("đủ các hiệu ứng của bản thiết kế, mỗi hiệu ứng chạy được ở ít nhất một địa hình", () => {
    expect(Object.keys(DIORAMA_FX).sort()).toEqual(
      [
        "sun_shine", "day", "sunset", "night",
        "evaporate", "cloud_form", "cloud_dark", "rain", "snow", "lightning", "rainbow", "wind", "river_flow",
        "seed", "sprout", "grow", "bloom", "fruit", "leaves_fall",
        "earth_spin", "earth_orbit", "moon_orbit",
        "swim", "float", "sink",
      ].sort(),
    );
    for (const [k, d] of Object.entries(DIORAMA_FX)) {
      expect(d.places.length, k).toBeGreaterThan(0);
      if (d.needs) expect(Object.keys(DIORAMA_FX), k).toContain(d.needs);
    }
  });

  it("hiệu ứng sai địa hình bị bỏ", () => {
    expect(resolveFx(["earth_spin", "rain"], "meadow")).toEqual(["rain"]);
    expect(resolveFx(["earth_spin", "rain"], "space")).toEqual(["earth_spin"]);
    expect(resolveFx(["sprout"], "coast")).toEqual([]);
  });

  it("mọi vật chạm được có hình hợp lệ và thuộc ít nhất một địa hình", () => {
    for (const [k, t] of Object.entries(DIORAMA_TARGETS)) {
      expect(isKnownPicture(t.picture), k).toBe(true);
      expect(t.places.length, k).toBeGreaterThan(0);
      for (const fx of t.when ?? []) expect(Object.keys(DIORAMA_FX), k).toContain(fx);
    }
  });
});

describe("sceneAt: nhóm thay thế", () => {
  const DAY = [{ fx: ["day"] }, { fx: ["sunset"] }, { fx: ["night"] }];
  it("thời điểm trong ngày thay nhau, không cộng dồn", () => {
    const s = sceneAt("meadow", DAY, 3);
    expect(s.active).toEqual(["night"]);
    expect(s.settled).toEqual([]);
  });

  const GROW = [{ fx: ["seed"] }, { fx: ["rain"] }, { fx: ["sprout"] }, { fx: ["grow"] }, { fx: ["bloom"] }];
  it("giai đoạn của cây thay nhau, còn mưa thì ở lại", () => {
    const s = sceneAt("garden", GROW, 4);
    expect(s.active).toEqual(["grow"]);
    expect(s.settled).toEqual(["cloud_form", "rain"]);
  });

  it("mưa rồi tuyết: cái sau thay cái trước", () => {
    expect(sceneAt("meadow", [{ fx: ["rain"] }, { fx: ["snow"] }], 2).settled).toEqual(["cloud_form"]);
  });

  it("Trái Đất tự quay và quay quanh Mặt Trời cộng dồn được", () => {
    const s = sceneAt("space", [{ fx: ["earth_spin"] }, { fx: ["earth_orbit"] }], 2);
    expect(s.active).toEqual(["earth_orbit"]);
    expect(s.settled).toEqual(["earth_spin"]);
  });
});

describe("sceneAt: tấm đứng", () => {
  const FROG = [
    { label: "Trứng ếch", picture: "egg" },
    { label: "Nòng nọc", picture: "tadpole", fx: ["swim"] },
    { label: "Ếch", picture: "frog" },
  ];
  it("bước không có hiệu ứng: tấm đứng trên bờ", () => {
    expect(sceneAt("pond", FROG, 1)).toMatchObject({ standee: "egg", standeeMode: "stand" });
  });
  it("swim / float / sink dùng hình của bước và đổi cách tấm đứng chuyển động", () => {
    expect(sceneAt("pond", FROG, 2)).toMatchObject({ standee: "tadpole", standeeMode: "swim", active: ["swim"] });
    expect(sceneAt("pond", [{ picture: "leaf", fx: ["float"] }], 1)).toMatchObject({ standee: "leaf", standeeMode: "float" });
    expect(sceneAt("pond", [{ picture: "stone", fx: ["sink"] }], 1)).toMatchObject({ standee: "stone", standeeMode: "sink" });
  });
  it("tấm đứng của bước thay nhau, không cộng dồn", () => {
    expect(sceneAt("pond", FROG, 3)).toMatchObject({ standee: "frog", standeeMode: "stand", settled: [] });
  });
  it("things: tối đa 4 hình hợp lệ, luôn có mặt", () => {
    const s = sceneAt("meadow", [{ fx: ["day"] }], 1, [{ picture: "cow" }, { picture: "nope-xyz" }, "rabbit", { picture: "cat" }, { picture: "dog" }, { picture: "pig" }]);
    expect(s.things).toEqual(["cow", "rabbit", "cat", "dog"]);
    expect(sceneAt("meadow", [], 0).things).toEqual([]);
  });
});

describe("câu đố chạm vào vật ở các địa hình mới", () => {
  it("vườn: bông hoa chỉ chạm được sau khi cây ra hoa", () => {
    const steps = [{ fx: ["seed"] }, { fx: ["sprout"] }, { fx: ["bloom"] }];
    expect(quizOptions(sceneAt("garden", steps, 2), "flower")).toEqual([]);
    expect(quizOptions(sceneAt("garden", steps, 3), "flower")).toContain("flower");
  });
  it("vườn: hạt giống không còn là vật chạm được khi đã nảy mầm", () => {
    const steps = [{ fx: ["seed"] }, { fx: ["sprout"] }];
    expect(quizOptions(sceneAt("garden", steps, 1), "seed")).toContain("seed");
    expect(quizOptions(sceneAt("garden", steps, 2), "seed")).toEqual([]);
  });
  it("đồng cỏ: ban đêm không chạm được Mặt Trời, chạm được Mặt Trăng", () => {
    const night = sceneAt("meadow", [{ fx: ["day"] }, { fx: ["night"] }], 2);
    expect(quizOptions(night, "sun")).toEqual([]);
    expect(quizOptions(night, "moon")).toContain("moon");
  });
  it("không gian: Mặt Trời, Trái Đất, Mặt Trăng luôn có mặt", () => {
    expect(quizOptions(sceneAt("space", [{ fx: ["earth_spin"] }], 1), "earth")).toEqual(["sun", "moon", "earth"].sort((a, b) => Object.keys(DIORAMA_TARGETS).indexOf(a) - Object.keys(DIORAMA_TARGETS).indexOf(b)));
  });
  it("vật không thuộc địa hình này thì không hỏi được", () => {
    expect(quizOptions(sceneAt("space", [{ fx: ["earth_spin"] }], 1), "sea")).toEqual([]);
  });
});
