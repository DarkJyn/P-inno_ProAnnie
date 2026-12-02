// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { edukitLibrary } from "../src/library";
import { PlanProvider } from "../src/plan";
import { expandQuiz, expandSteps } from "../src/diorama/compact";
import { sceneAt } from "../src/diorama/state";

afterEach(cleanup);

describe("expandSteps: chương trình Diorama rút gọn", () => {
  it("mảng khóa hiệu ứng: nhãn từ kế hoạch, hình từ từ vựng", () => {
    const steps = expandSteps([["sun_shine"], ["evaporate"], ["cloud_dark", "rain"]], ["Nắng lên", "Nước bốc hơi", "Mưa rơi"]);
    expect(steps).toEqual([
      { label: "Nắng lên", picture: "sun", fx: ["sun_shine"] },
      { label: "Nước bốc hơi", picture: "steam", fx: ["evaporate"] },
      { label: "Mưa rơi", picture: "cloud", fx: ["cloud_dark", "rain"] },
    ]);
  });

  it("hai bước liền nhau không trùng hình thẻ nếu bước sau còn hiệu ứng khác", () => {
    const steps = expandSteps([["cloud_form"], ["cloud_dark", "rain"], ["cloud_dark"]]);
    expect(steps.map((s) => s.picture)).toEqual(["cloud", "rain", "cloud"]);
  });

  it("không có kế hoạch: nhãn mặc định của hiệu ứng đầu", () => {
    expect(expandSteps([["evaporate"], "rain"])).toEqual([
      { label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"] },
      { label: "Mưa rơi xuống", picture: "rain", fx: ["rain"] },
    ]);
  });

  it("khóa hình là tấm đứng; hình đi kèm hiệu ứng bơi", () => {
    const steps = expandSteps(["frog", ["tadpole", "swim"], ["float", "egg"]], ["Ếch", "Nòng nọc", "Trứng"]);
    expect(steps).toEqual([
      { label: "Ếch", picture: "frog", fx: [] },
      { label: "Nòng nọc", picture: "tadpole", fx: ["swim"] },
      { label: "Trứng", picture: "egg", fx: ["float"] },
    ]);
    expect(sceneAt("pond", steps, 2)).toMatchObject({ standee: "tadpole", standeeMode: "swim" });
    expect(sceneAt("pond", steps, 1)).toMatchObject({ standee: "frog", standeeMode: "stand" });
  });

  it("dạng đầy đủ giữ nguyên, nhãn của chính nó thắng nhãn kế hoạch; trộn hai dạng vẫn được", () => {
    const steps = expandSteps([{ label: "Tự ghi", picture: "sun", fx: ["day"] }, ["night"], { picture: "frog" }], ["A", "B", "C"]);
    expect(steps).toEqual([
      { label: "Tự ghi", picture: "sun", fx: ["day"] },
      { label: "B", picture: "moon", fx: ["night"] },
      { label: "C", picture: "frog", fx: [] },
    ]);
  });

  it("dữ liệu méo: bỏ null, khóa lạ không thành hình, không ném lỗi", () => {
    expect(expandSteps("nope")).toEqual([]);
    expect(expandSteps([null, 5, ["teleport"], { label: "Một", fx: "rain" }])).toEqual([
      { label: "", fx: [] },
      { label: "Một", picture: "rain", fx: ["rain"] },
    ]);
  });
});

describe("expandQuiz", () => {
  it("chuỗi là khóa đáp án, câu hỏi lấy từ kế hoạch", () => {
    expect(expandQuiz("steam", "Mây từ đâu ra?")).toEqual({ question: "Mây từ đâu ra?", answer: "steam" });
    expect(expandQuiz("steam")).toEqual({ question: "", answer: "steam" });
  });
  it("dạng đầy đủ giữ câu hỏi của nó", () => {
    expect(expandQuiz({ question: "Q?", answer: "cloud" }, "Khác")).toEqual({ question: "Q?", answer: "cloud" });
    expect(expandQuiz({ answer: "cloud" }, "Khác")).toEqual({ question: "Khác", answer: "cloud" });
  });
  it("không có đáp án thì không có câu đố", () => {
    expect(expandQuiz(undefined, "Q")).toBeNull();
    expect(expandQuiz({ question: "Q" })).toBeNull();
    expect(expandQuiz(7)).toBeNull();
  });
});

const COMPACT = `root = Scene("Vì sao trời mưa?", [rain], "rain")
rain = Diorama("coast", [["sun_shine"], ["evaporate"], ["cloud_form"], ["cloud_dark", "rain"]], true, "steam")`;
const PLAN = { steps: ["Nắng sưởi ấm biển", "Nước bốc hơi", "Hơi nước thành mây", "Mây nặng thành mưa"], quiz: { question: "Mây được tạo từ gì?" } };

describe("Diorama dạng rút gọn (jsdom, bản 2D)", () => {
  it("nhãn bước lấy từ kế hoạch, câu hỏi của câu đố lấy từ kế hoạch", () => {
    const onError = vi.fn();
    const { container } = render(
      <PlanProvider plan={PLAN}>
        <Renderer response={COMPACT} library={edukitLibrary} onError={onError} />
      </PlanProvider>,
    );
    expect(onError.mock.calls.flatMap((c) => c[0]).filter((e: { code: string }) => e.code === "render-error")).toEqual([]);
    expect(container.querySelectorAll(".ek-tile")).toHaveLength(4);
    expect(container.textContent).toContain("Nước bốc hơi");
    expect(container.querySelector(".ek-dio")?.getAttribute("data-quiz")).toBe("ask");
    expect(container.querySelector('.ek-dio-quiz[role="group"]')?.getAttribute("aria-label")).toBe("Mây được tạo từ gì?");
    expect(container.querySelector('button[aria-label="Nghe câu hỏi"]')).not.toBeNull();
  });

  it("không có kế hoạch: nhãn mặc định, câu đố vẫn chạm được, không có nút loa", () => {
    const { container } = render(<Renderer response={COMPACT} library={edukitLibrary} />);
    expect(container.textContent).toContain("Hơi nước bay lên");
    expect(container.querySelector(".ek-dio")?.getAttribute("data-quiz")).toBe("ask");
    expect(container.querySelector('button[aria-label="Hơi nước"]')).not.toBeNull();
    expect(container.querySelector('button[aria-label="Nghe câu hỏi"]')).toBeNull();
  });
});

describe("fixture của kind (hình mẫu khi không có AI) tự nhất quán", () => {
  it("kế hoạch khác chủ đề không đổi được nhãn và câu hỏi của fixture", async () => {
    const { edukitFixtures } = await import("../src/fixtures");
    const frogPlan = { steps: ["Trứng ếch", "Nòng nọc", "Ếch con", "Ếch lớn"], quiz: { question: "Ếch con lúc nhỏ gọi là gì?" } };
    const { container } = render(
      <PlanProvider plan={frogPlan}>
        <Renderer response={edukitFixtures.cycle} library={edukitLibrary} />
      </PlanProvider>,
    );
    expect(container.textContent).toContain("Hơi nước bay lên");
    expect(container.textContent).not.toContain("Nòng nọc");
    expect(container.querySelector('.ek-dio-quiz[role="group"]')?.getAttribute("aria-label")).toBe("Mây được tạo từ gì?");
  });
});
