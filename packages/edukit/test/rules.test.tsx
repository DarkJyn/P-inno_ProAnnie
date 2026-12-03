// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Renderer, createParser } from "@openuidev/react-lang";
import type { VisualPlan } from "@proannie/contracts";
import { checkDiorama, planFallbackProgram } from "../src/rules";
import { edukitJSONSchema, edukitLibrary } from "../src/library";

afterEach(cleanup);

const RAIN = { place: "coast", steps: [["sun_shine"], ["evaporate"], ["cloud_form"], ["cloud_dark", "rain"]] };
const STEPS4 = ["Nắng sưởi ấm biển", "Nước bốc hơi", "Hơi nước thành mây", "Mây nặng thành mưa"];

describe("rules.ts là module thuần", () => {
  it("không kéo React hay file .tsx vào (server import được)", () => {
    const seen = new Set<string>();
    const walk = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/from "react|from "motion|from "three|@openuidev/);
      for (const m of src.matchAll(/from "(\.[^"]+)"/g)) {
        const base = resolve(dirname(file), m[1]!);
        const ts = [base + ".ts", resolve(base, "index.ts")].find(existsSync);
        expect(ts, `${file} → ${m[1]} phải là file .ts`).toBeTruthy();
        walk(ts!);
      }
    };
    walk(resolve(process.cwd(), "src/rules.ts"));
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe("checkDiorama", () => {
  it("đúng số bước, khóa hợp lệ, đáp án có mặt ở bước cuối", () => {
    expect(checkDiorama({ ...RAIN, quiz: "steam" }, { steps: STEPS4, quiz: { answer: "Hơi nước" } })).toEqual({ ok: true, unknown: 0, quiz: "ok" });
  });

  it("lệch từ 2 bước trở lên (hoặc không có bước) thì không đạt", () => {
    expect(checkDiorama(RAIN, { steps: STEPS4.slice(0, 2) }).ok).toBe(false);
    expect(checkDiorama(RAIN, { steps: [...STEPS4, "Năm", "Sáu"] }).ok).toBe(false);
    expect(checkDiorama({ place: "coast", steps: [] }, {}).ok).toBe(false);
    expect(checkDiorama({ place: "coast", steps: [] }, { steps: ["Một", "Hai"] }).ok).toBe(false);
  });

  it("thừa đúng 1 bước: gộp hai bước cuối thành một, giữ sa bàn", () => {
    const v = checkDiorama(RAIN, { steps: STEPS4.slice(0, 3) });
    expect(v.ok).toBe(true);
    expect(v.steps).toEqual([["sun_shine"], ["evaporate"], ["cloud_form", "cloud_dark", "rain"]]);
  });

  it("thiếu đúng 1 bước: bước cuối diễn lại cho bước còn thiếu", () => {
    const v = checkDiorama(RAIN, { steps: [...STEPS4, "Mưa tạnh"] });
    expect(v.ok).toBe(true);
    expect(v.steps).toEqual([["sun_shine"], ["evaporate"], ["cloud_form"], ["cloud_dark", "rain"], ["cloud_dark", "rain"]]);
  });

  it("chỉnh số bước: dạng đầy đủ và bước là hình được đổi về danh sách khóa (nhãn lấy từ kế hoạch)", () => {
    const pond = { place: "pond", steps: [["egg", "float"], { label: "Nòng nọc", picture: "tadpole", fx: ["swim"] }, "frog"] };
    expect(checkDiorama(pond, { steps: ["Trứng", "Ếch"] }).steps).toEqual([["egg", "float"], ["tadpole", "swim", "frog"]]);
    expect(checkDiorama(pond, { steps: ["Một", "Hai", "Ba", "Bốn"] }).steps).toEqual([["egg", "float"], { label: "Nòng nọc", picture: "tadpole", fx: ["swim"] }, "frog", ["frog"]]);
  });

  it("đúng số bước thì không có steps trong kết quả; câu đố được xét trên các bước đã chỉnh", () => {
    expect(checkDiorama(RAIN, { steps: STEPS4 }).steps).toBeUndefined();
    expect(checkDiorama({ ...RAIN, quiz: "rain" }, { steps: STEPS4.slice(0, 3), quiz: { answer: "Mưa" } }).quiz).toBe("ok");
  });

  it("kế hoạch không có bước (hoặc 1 bước) thì không so số bước", () => {
    expect(checkDiorama(RAIN, {}).ok).toBe(true);
    expect(checkDiorama(RAIN, { steps: ["Một"] }).ok).toBe(true);
  });

  it("đếm khóa lạ: địa hình, hiệu ứng, hiệu ứng sai địa hình, hình lạ", () => {
    const v = checkDiorama({ place: "mars", steps: [["teleport", "rain"], ["earth_spin"], "khong-co-hinh-nay", { label: "X", fx: ["zzz"] }] }, {});
    expect(v.unknown).toBe(5);
    expect(v.ok).toBe(true);
  });

  it("không có câu đố", () => {
    expect(checkDiorama(RAIN, { steps: STEPS4 }).quiz).toBe("none");
  });

  it("đáp án sai được sửa theo nhãn tiếng Việt của kế hoạch", () => {
    expect(checkDiorama({ ...RAIN, quiz: "vapour" }, { steps: STEPS4, quiz: { answer: "hơi nước." } }).quiz).toEqual({ answer: "steam" });
    expect(checkDiorama({ ...RAIN, quiz: { question: "?", answer: "moon" } }, { steps: STEPS4, quiz: { answer: "Đám mây" } }).quiz).toEqual({ answer: "cloud" });
  });

  it("không sửa được thì bỏ câu đố trong cảnh", () => {
    // Mặt Trăng không có mặt ở cảnh mưa, và đáp án của kế hoạch không phải vật chạm được
    expect(checkDiorama({ ...RAIN, quiz: "moon" }, { steps: STEPS4, quiz: { answer: "Vì trời lạnh" } }).quiz).toBe("drop");
    expect(checkDiorama({ ...RAIN, quiz: "moon" }, { steps: STEPS4, quiz: { answer: "Mặt Trăng" } }).quiz).toBe("drop");
  });
});

describe("planFallbackProgram", () => {
  const plan = (over: Partial<VisualPlan>): VisualPlan => ({ topic: 'Vì sao "trời" mưa?', ageBand: "5-6", kind: "cycle", keyIdea: "x", steps: STEPS4, ...over });
  const parser = createParser(edukitJSONSchema(), "Scene");

  it("cycle: vòng 2D dựng từ chính các bước của kế hoạch, có hình đoán được", () => {
    const src = planFallbackProgram(plan({}))!;
    const r = parser.parse(src);
    expect(r.meta.errors).toEqual([]);
    expect(r.meta.unresolved).toEqual([]);
    expect(r.root!.props.title).toBe('Vì sao "trời" mưa?');
    const main = (r.root!.props.children as { typeName: string; props: { steps: { label: string; picture?: string }[] } }[])[0]!;
    expect(main.typeName).toBe("Cycle");
    expect(main.props.steps.map((s) => s.label)).toEqual(STEPS4);
    expect(main.props.steps[1]!.picture).toBe("steam");
    expect(main.props.steps[3]!.picture).toBe("cloud");
  });

  it("process_steps: hàng bước", () => {
    const src = planFallbackProgram(plan({ kind: "process_steps", steps: ["Gieo hạt", "Tưới nước"] }))!;
    expect(src).toContain("ProcessSteps(");
    const onError = vi.fn();
    const { container } = render(<Renderer response={src} library={edukitLibrary} onError={onError} />);
    expect(container.querySelectorAll(".ek-tile")).toHaveLength(2);
    expect(onError.mock.calls.flatMap((c) => c[0]).filter((e: { code: string }) => e.code === "render-error")).toEqual([]);
  });

  it("chữ lạ trong bước không phá cú pháp", () => {
    const src = planFallbackProgram(plan({ steps: ['Nói "a"\nxuống dòng \\ gạch', "Bước `hai`)"] }))!;
    const r = parser.parse(src);
    expect(r.meta.errors).toEqual([]);
    expect(r.root!.typeName).toBe("Scene");
  });

  it("kind khác, hoặc dưới 2 bước: không có (dùng fixture)", () => {
    expect(planFallbackProgram(plan({ kind: "counting" }))).toBeNull();
    expect(planFallbackProgram(plan({ steps: ["Một"] }))).toBeNull();
    expect(planFallbackProgram(plan({ steps: undefined }))).toBeNull();
  });
});

describe("checkDiorama đối chiếu đáp án với kế hoạch", () => {
  it("khóa hợp lệ nhưng khác đáp án của kế hoạch → sửa theo kế hoạch", () => {
    const rain4 = { ...RAIN, quiz: "cloud" };
    expect(checkDiorama(rain4, { steps: STEPS4, quiz: { answer: "Mưa" } }).quiz).toEqual({ answer: "rain" });
    expect(checkDiorama(rain4, { steps: STEPS4, quiz: { answer: "Đám mây" } }).quiz).toBe("ok");
  });

  it("đáp án của kế hoạch viết gọn vẫn khớp được vật trong cảnh", () => {
    expect(checkDiorama({ ...RAIN, quiz: "sun" }, { steps: STEPS4, quiz: { answer: "Mây" } }).quiz).toEqual({ answer: "cloud" });
    expect(checkDiorama({ ...RAIN, quiz: "cloud" }, { steps: STEPS4, quiz: { answer: "mặt trời" } }).quiz).toEqual({ answer: "sun" });
  });

  it("đáp án của kế hoạch không phải vật chạm được: giữ khóa hợp lệ của AI", () => {
    expect(checkDiorama({ ...RAIN, quiz: "cloud" }, { steps: STEPS4, quiz: { answer: "Vì trời lạnh" } }).quiz).toBe("ok");
  });

  it("kế hoạch không có câu đố mà AI vẫn ghi → gỡ câu đố khỏi sa bàn", () => {
    expect(checkDiorama({ ...RAIN, quiz: "steam" }, { steps: STEPS4 }).quiz).toBe("remove");
    expect(checkDiorama({ ...RAIN, quiz: "steam" }, { steps: STEPS4, quiz: null }).quiz).toBe("remove");
  });
});
