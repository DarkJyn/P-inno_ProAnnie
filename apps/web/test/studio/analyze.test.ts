// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildProof, componentUsage, mainComponent, parseReply, replySteps, type ParseSummary } from "@/studio/analyze";
import { applyEvent, type Turn } from "@/studio/useStudio";

const KNOWN = new Set(["Scene", "CountingObjects", "Quiz", "Diorama"]);
const OK_PARSE: ParseSummary = { errors: 0, unresolved: 0, incomplete: false, hasRoot: true, statements: 3 };

const turn = (over: Partial<Turn> = {}): Turn => ({
  id: 1,
  question: "3 cộng 2 bằng mấy?",
  ageBand: "5-6",
  stage: "done",
  reply: "Mình đếm nhé!\n\n1. Có 3 quả\n2. Thêm 2 quả\n\nVậy là mấy?",
  plan: { topic: "3 + 2", ageBand: "5-6", kind: "counting", keyIdea: "3 thêm 2", steps: ["Có 3", "Thêm 2"] },
  program: 'root = Scene("Đếm", [c, q])\nc = CountingObjects("apple", [3, 2], "+", "x", false)\nq = Quiz("Mấy?", ["4", "5"], "5", "count")',
  t: { textAt: 300, planAt: 900, uiAt: 1000, doneAt: 1800 },
  quiz: [],
  domBytes: 20_000,
  ...over,
});

describe("parseReply / replySteps", () => {
  it("tách đoạn văn và danh sách bước đánh số", () => {
    const blocks = parseReply("Chào bé!\n\n1. Một\n2) Hai\n\nHết rồi?");
    expect(blocks).toEqual([
      { type: "p", text: "Chào bé!" },
      { type: "steps", items: ["Một", "Hai"] },
      { type: "p", text: "Hết rồi?" },
    ]);
    expect(replySteps("a\n1. x\n2. y")).toEqual(["x", "y"]);
  });

  it("stream dở dòng bước vẫn không vỡ", () => {
    expect(parseReply("1. Một\n2.")).toEqual([
      { type: "steps", items: ["Một"] },
      { type: "p", text: "2." },
    ]);
  });
});

describe("componentUsage", () => {
  it("đếm component, bỏ qua chữ trong chuỗi", () => {
    const u = componentUsage('root = Scene("Hình Quiz(giả)", [a, b])\na = Quiz("x", [], "y")\nb = Quiz("z", [], "w")');
    expect(u).toEqual([
      { name: "Scene", count: 1 },
      { name: "Quiz", count: 2 },
    ]);
  });
});

describe("buildProof", () => {
  const byId = (items: ReturnType<typeof buildProof>) => Object.fromEntries(items.map((i) => [i.id, i.status]));

  it("lượt hoàn chỉnh: 5 đạt, câu đố chờ bé bấm", () => {
    expect(byId(buildProof(turn(), OK_PARSE, KNOWN))).toEqual({
      stream: "pass",
      syntax: "pass",
      library: "pass",
      interactive: "pending",
      steps: "pass",
      compact: "pass",
    });
  });

  it("bấm đáp án → interactive đạt và ghi đúng/sai", () => {
    const items = buildProof(turn({ quiz: [{ choice: "5", correct: true }] }), OK_PARSE, KNOWN);
    expect(items.find((i) => i.id === "interactive")).toMatchObject({ status: "pass", detail: expect.stringContaining("đúng") });
  });

  it("phát hiện thành phần lạ, lỗi cú pháp, lệch số bước", () => {
    const bad = turn({ program: 'root = Scene("x", [a])\na = Evil("x")', reply: "1. Chỉ một bước" });
    const r = byId(buildProof(bad, { ...OK_PARSE, errors: 2 }, KNOWN));
    expect(r.library).toBe("fail");
    expect(r.syntax).toBe("fail");
    expect(r.steps).toBe("fail");
  });

  it("đang vẽ → chưa kết luận cú pháp/đo/bước; plan null → mọi phép đều không áp dụng", () => {
    const drawing = byId(buildProof(turn({ stage: "drawing", domBytes: undefined, t: { uiAt: 1000 } }), null, KNOWN));
    expect(drawing).toMatchObject({ stream: "pass", syntax: "pending", compact: "pending", steps: "pending" });
    const none = buildProof(turn({ plan: null, program: "" }), null, KNOWN);
    expect(none.every((i) => i.status === "pass")).toBe(true);
  });

  it("mã không rút gọn nổi (HTML < 5× mã) → compact fail", () => {
    expect(byId(buildProof(turn({ domBytes: 100 }), OK_PARSE, KNOWN)).compact).toBe("fail");
  });
});

describe("applyEvent", () => {
  it("ghép text/ui, ghi mốc thời gian đầu tiên, chuyển stage đúng thứ tự", () => {
    let t = turn({ stage: "thinking", reply: "", program: "", plan: undefined, t: {}, domBytes: undefined });
    t = applyEvent(t, { t: "meta", source: "mock", model: "m" }, 5);
    t = applyEvent(t, { t: "text", d: "Chào " }, 100);
    t = applyEvent(t, { t: "text", d: "bé" }, 140);
    expect([t.reply, t.stage, t.t.textAt]).toEqual(["Chào bé", "writing", 100]);
    t = applyEvent(t, { t: "plan", plan: turn().plan! }, 200);
    t = applyEvent(t, { t: "ui", d: "root" }, 260);
    t = applyEvent(t, { t: "ui", d: " = " }, 280);
    expect([t.program, t.stage, t.t.uiAt, t.t.planAt]).toEqual(["root = ", "drawing", 260, 200]);
    t = applyEvent(t, { t: "done" }, 400);
    expect([t.stage, t.t.doneAt]).toEqual(["done", 400]);
  });

  it("plan null giữ nguyên stage; lỗi sau lỗi không bị done ghi đè", () => {
    let t = turn({ stage: "writing", plan: undefined });
    t = applyEvent(t, { t: "plan", plan: null }, 50);
    expect([t.plan, t.stage]).toEqual([null, "writing"]);
    t = applyEvent(t, { t: "error", message: "x" }, 60);
    t = applyEvent(t, { t: "done" }, 70);
    expect([t.stage, t.error]).toEqual(["error", "x"]);
  });
});

describe("mainComponent: component thật của hình (không suy từ kind)", () => {
  it("lấy component của phần tử đầu trong Scene", () => {
    expect(mainComponent('root = Scene("Mưa", [rain], "rain")\nrain = Diorama("coast", [["rain"]], true, "cloud")')).toBe("Diorama");
    expect(mainComponent('root = Scene("Đếm", [c, q])\nc = CountingObjects("apple", [3])\nq = Quiz("?", ["3"], "3")')).toBe("CountingObjects");
    expect(mainComponent('root = Scene("Vòng", [Cycle([{label: "a"}])])')).toBe("Cycle");
  });

  it("hình dự phòng nối sau: định nghĩa cuối cùng thắng", () => {
    const src = 'root = Scene("Mưa", [d])\nd = Diorama("coast", [["rain"]])\n// fallback\nroot = Scene("Mưa", [main], "rain")\nmain = Cycle([{label: "a"}, {label: "b"}])';
    expect(mainComponent(src)).toBe("Cycle");
  });

  it("chưa đủ để biết (đang stream, hoặc chỉ có tiêu đề chứa chữ giống mã) thì trả null", () => {
    expect(mainComponent("")).toBeNull();
    expect(mainComponent('root = Scene("Mưa", [rain')).toBeNull();
    expect(mainComponent('root = Scene("a = Cycle(", [')).toBeNull();
  });
});
