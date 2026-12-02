// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createFpsWatch } from "../src/diorama/quality";

describe("createFpsWatch", () => {
  it("khung hình mượt thì giữ bậc 0", () => {
    const w = createFpsWatch();
    let t: number = 0;
    for (let i = 0; i < 600; i++) t = w.sample(16.7);
    expect(t).toBe(0);
  });

  it("chậm kéo dài thì hạ từng bậc, tối đa 3", () => {
    const w = createFpsWatch();
    const run = (ms: number) => {
      let t: number = 0;
      for (let e = 0; e < ms; e += 50) t = w.sample(50);
      return t;
    };
    expect(run(3000)).toBe(1);
    expect(run(3000)).toBe(2);
    expect(run(3000)).toBe(3);
    expect(run(3000)).toBe(3);
  });

  it("bỏ qua khung dài bất thường (tab vừa quay lại)", () => {
    const w = createFpsWatch();
    expect(w.sample(5000)).toBe(0);
    let t: number = 0;
    for (let i = 0; i < 400; i++) t = w.sample(16.7);
    expect(t).toBe(0);
  });

  it("một quãng chậm ngắn giữa các quãng mượt không hạ bậc", () => {
    const w = createFpsWatch();
    let t: number = 0;
    for (let i = 0; i < 10; i++) t = w.sample(50); // 0.5 s chậm
    for (let i = 0; i < 300; i++) t = w.sample(16.7);
    expect(t).toBe(0);
  });

  it("máy cực chậm (mọi khung đều dài hơn nửa giây) vẫn bị hạ bậc tới 3", () => {
    const w = createFpsWatch();
    let t: number = 0;
    for (let i = 0; i < 20; i++) t = w.sample(600);
    expect(t).toBe(3);
  });
});
