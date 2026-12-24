/**
 * Kịch bản mẫu cho MockLiveSession (chạy không cần key): từ khoá → VisualPlan + lời Annie.
 * Thuần, test được. So khớp không dấu để bé/phụ huynh gõ "vi sao troi mua" vẫn ra.
 */
import type { VisualPlan } from "@proannie/contracts";

export interface MockAnswer {
  plan: VisualPlan | null;
  /** Câu mở đầu nói ngay sau khi phát showVisual. */
  intro: string;
  /** Lời cho từng bước (cùng độ dài với plan.steps nếu có). */
  stepLines: string[];
  /** Câu đố cuối lượt (đọc to). */
  outro: string;
}

interface Entry {
  keys: string[][]; // mỗi nhóm: mọi từ phải có mặt (AND); giữa các nhóm: OR
  build(text: string): MockAnswer;
}

export function normalizeVi(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
}

const AGE = "5-6" as const;

function simple(plan: VisualPlan, intro: string, stepLines: string[], outro?: string): MockAnswer {
  return { plan, intro, stepLines, outro: outro ?? plan.quiz?.question ?? "Bé còn muốn hỏi gì nữa không?" };
}

const ENTRIES: Entry[] = [
  {
    keys: [["troi", "mua"], ["mua roi"], ["con mua"], ["nuoc mua"]],
    build: () =>
      simple(
        {
          topic: "Vì sao trời mưa?",
          ageBand: AGE,
          kind: "cycle",
          keyIdea: "Nước bay lên thành mây, rồi rơi xuống thành mưa.",
          steps: ["Mặt trời làm nước nóng", "Hơi nước bay lên", "Hơi nước thành mây", "Mây nặng, mưa rơi"],
          quiz: { question: "Mưa rơi từ đâu xuống?", kind: "choose", answer: "Đám mây" },
        },
        "Để Annie vẽ cho bé xem nhé!",
        [
          "Mặt trời chiếu làm nước ở sông, biển nóng lên.",
          "Nước biến thành hơi, bay lên cao.",
          "Trên cao trời lạnh. Hơi nước thành giọt nước bé xíu, gom lại thành mây.",
          "Mây nặng quá, nước rơi xuống. Thế là trời mưa!",
        ],
      ),
  },
  {
    keys: [["ech"], ["nong noc"]],
    build: () =>
      simple(
        {
          topic: "Vòng đời của con ếch",
          ageBand: AGE,
          kind: "cycle",
          keyIdea: "Ếch lớn lên từ trứng, qua nòng nọc, thành ếch.",
          steps: ["Trứng ếch", "Nòng nọc", "Nòng nọc có chân", "Ếch con", "Ếch trưởng thành"],
          // Hỏi một con vật có MỘT đáp án: hai lựa chọn sai không được là giai đoạn khác của chính con ếch.
          quiz: { question: "Con gì có đuôi, bơi trong nước, rồi mọc chân thành ếch?", kind: "choose", answer: "Nòng nọc", choices: ["Nòng nọc", "Con cá", "Con vịt con"] },
        },
        "Ếch lớn lên kỳ diệu lắm! Bé xem nhé.",
        [
          "Đầu tiên là những quả trứng ếch nhỏ xíu.",
          "Trứng nở ra nòng nọc, có đuôi để bơi.",
          "Nòng nọc mọc chân dần dần.",
          "Đuôi ngắn lại, thành ếch con.",
          "Ếch con lớn lên thành ếch trưởng thành, rồi lại đẻ trứng.",
        ],
      ),
  },
  {
    keys: [["cay"], ["hat", "moc"]],
    build: () =>
      simple(
        {
          topic: "Cây lớn lên như thế nào?",
          ageBand: AGE,
          kind: "process_steps",
          keyIdea: "Hạt cần nước, đất và nắng để thành cây.",
          steps: ["Gieo hạt xuống đất", "Tưới nước", "Hạt nảy mầm", "Nắng chiếu, cây con lớn lên"],
          quiz: { question: "Cái gì chiếu nắng cho cây?", kind: "choose", answer: "Mặt Trời" },
        },
        "Annie vẽ hạt giống cho bé xem nhé!",
        [
          "Mình gieo hạt xuống đất.",
          "Mình tưới nước cho hạt.",
          "Hạt uống nước rồi nảy mầm.",
          "Ông Mặt Trời chiếu nắng, cây con lớn lên từng ngày.",
        ],
      ),
  },
  {
    keys: [["dong ho"], ["may gio"], ["xem gio"]],
    build: () =>
      simple(
        {
          topic: "Xem đồng hồ",
          ageBand: AGE,
          kind: "clock",
          keyIdea: "Kim ngắn chỉ giờ, kim dài chỉ phút.",
          steps: ["Tìm kim ngắn", "Kim ngắn chỉ số 3", "Kim dài chỉ số 12", "Là 3 giờ đúng"],
          data: { hour: 3, minute: 0 },
          quiz: { question: "Kim ngắn chỉ số 7, kim dài chỉ số 12. Mấy giờ?", kind: "choose", answer: "7 giờ" },
        },
        "Mình cùng xem đồng hồ nhé!",
        ["Bé tìm kim ngắn trước nhé.", "Kim ngắn chỉ số 3.", "Kim dài chỉ số 12.", "Vậy là 3 giờ đúng!"],
      ),
  },
  {
    keys: [["cau vong"]],
    build: () =>
      simple(
        {
          topic: "Cầu vồng có từ đâu?",
          ageBand: AGE,
          kind: "process_steps",
          keyIdea: "Nắng chiếu qua giọt mưa tạo ra cầu vồng.",
          steps: ["Trời vừa mưa", "Nắng chiếu ra", "Nắng đi qua giọt nước", "Hiện bảy màu"],
          quiz: { question: "Cầu vồng có mấy màu?", kind: "count", answer: "7" },
        },
        "Cầu vồng đẹp lắm! Bé xem nè.",
        [
          "Trời vừa mưa xong, còn nhiều giọt nước.",
          "Ông mặt trời ló ra.",
          "Ánh nắng đi qua những giọt nước nhỏ.",
          "Ánh nắng tách thành bảy màu. Đó là cầu vồng!",
        ],
      ),
  },
  {
    keys: [["hinh tam giac"], ["hinh vuong"], ["hinh tron"], ["hinh chu nhat"]],
    build: () =>
      simple(
        {
          topic: "Các hình cơ bản",
          ageBand: AGE,
          kind: "shapes",
          keyIdea: "Mỗi hình có số cạnh khác nhau.",
          steps: ["Hình tròn không có cạnh", "Hình tam giác 3 cạnh", "Hình vuông 4 cạnh bằng nhau"],
          quiz: { question: "Hình tam giác có mấy cạnh?", kind: "count", answer: "3" },
        },
        "Mình cùng chơi với các hình nhé!",
        [
          "Hình tròn tròn xoe, không có cạnh nào.",
          "Hình tam giác có ba cạnh.",
          "Hình vuông có bốn cạnh dài bằng nhau.",
        ],
      ),
  },
  {
    keys: [["chia deu"], ["chia", "keo"], ["chia", "ban"]],
    build: () =>
      simple(
        {
          topic: "Chia đều 6 cái kẹo cho 2 bạn",
          ageBand: "lop2",
          kind: "equal_groups",
          keyIdea: "Chia đều là mỗi bạn được bằng nhau.",
          steps: ["Có 6 cái kẹo", "Chia cho 2 bạn", "Mỗi bạn 3 cái"],
          data: { total: 6, groups: 2, each: 3 },
          quiz: { question: "8 cái kẹo chia đều cho 2 bạn, mỗi bạn mấy cái?", kind: "count", answer: "4" },
        },
        "Mình cùng chia kẹo nhé!",
        ["Mình có 6 cái kẹo.", "Mình chia cho 2 bạn, lần lượt từng cái.", "Mỗi bạn được 3 cái. Bằng nhau!"],
      ),
  },
  {
    keys: [["mot nua"], ["phan hai"], ["phan so"]],
    build: () =>
      simple(
        {
          topic: "Một nửa là gì?",
          ageBand: "lop2",
          kind: "fraction",
          keyIdea: "Một nửa là chia làm hai phần bằng nhau, lấy một phần.",
          steps: ["Có một cái bánh", "Cắt làm 2 phần bằng nhau", "Lấy 1 phần là một nửa"],
          data: { numerator: 1, denominator: 2 },
          quiz: { question: "Cắt bánh làm 2 phần bằng nhau, mỗi phần gọi là gì?", kind: "choose", answer: "Một nửa" },
        },
        "Annie vẽ cái bánh cho bé nhé!",
        ["Đây là một cái bánh tròn.", "Mình cắt làm hai phần bằng nhau.", "Lấy một phần. Đó là một nửa cái bánh!"],
      ),
  },
  {
    keys: [["lon hon"], ["nho hon"], ["so sanh"], ["nhieu hon"]],
    build: () =>
      simple(
        {
          topic: "Số nào lớn hơn: 5 hay 3?",
          ageBand: "lop1",
          kind: "compare",
          keyIdea: "Nhóm nhiều đồ vật hơn thì số lớn hơn.",
          steps: ["Đếm nhóm 5", "Đếm nhóm 3", "5 nhiều hơn 3"],
          data: { left: 5, right: 3 },
          quiz: { question: "Số nào lớn hơn: 2 hay 4?", kind: "choose", answer: "4" },
        },
        "Mình cùng so sánh nhé!",
        ["Bên này có 5 quả táo.", "Bên kia có 3 quả táo.", "5 nhiều hơn 3. Vậy 5 lớn hơn 3!"],
      ),
  },
  {
    keys: [["ghep van"], ["danh van"], ["dau huyen"], ["ghep", "thanh tieng"]],
    build: () =>
      simple(
        {
          topic: "Ghép b với a thành tiếng gì?",
          ageBand: "lop1",
          kind: "phonics",
          keyIdea: "Ghép b với a được ba, thêm dấu huyền thành bà.",
          steps: ["Âm b", "Vần a", "Thêm dấu huyền", "Đọc: bà"],
          data: { parts: ["b", "a"], tone: "huyền", word: "bà" },
          quiz: { question: "Ba thêm dấu huyền thành tiếng gì?", kind: "choose", answer: "bà" },
        },
        "Mình cùng ghép vần nhé!",
        ["Đây là âm bờ.", "Đây là vần a.", "Bờ a ba. Thêm dấu huyền nữa nè.", "Bờ a ba huyền bà! Bà của bé đó!"],
      ),
  },
  {
    keys: [["phan loai"], ["song o dau"], ["song duoi nuoc"], ["xep", "nhom"]],
    build: () =>
      simple(
        {
          topic: "Con vật sống ở đâu?",
          ageBand: AGE,
          kind: "sorting",
          keyIdea: "Có con sống dưới nước, có con sống trên cạn.",
          steps: ["Sống dưới nước", "Sống trên cạn"],
          quiz: { question: "Con cá sống ở đâu?", kind: "choose", answer: "Dưới nước" },
        },
        "Mình cùng xếp con vật vào nhóm nhé!",
        ["Cá, cá voi, nòng nọc sống dưới nước.", "Bò, thỏ, gà sống trên cạn."],
      ),
  },
  {
    keys: [["dai nhat"], ["ngan nhat"], ["cao nhat"], ["thap nhat"], ["do", "dai"]],
    build: () =>
      simple(
        {
          topic: "Vật nào dài nhất?",
          ageBand: "lop1",
          kind: "measure",
          keyIdea: "Đếm số ô: vật nào nhiều ô nhất thì dài nhất.",
          steps: ["Bút chì dài 6 ô", "Bút sáp dài 4 ô", "Bàn chải dài 8 ô"],
          quiz: { question: "Vật nào dài nhất?", kind: "choose", answer: "Bàn chải" },
        },
        "Mình cùng đo bằng ô nhé!",
        ["Bút chì dài 6 ô.", "Bút sáp ngắn hơn, chỉ 4 ô.", "Bàn chải dài 8 ô, dài nhất luôn!"],
      ),
  },
  {
    keys: [["bieu do"], ["nhieu nhat"], ["it nhat"]],
    build: () =>
      simple(
        {
          topic: "Quả nào nhiều nhất?",
          ageBand: "lop1",
          kind: "pictograph",
          keyIdea: "Cột nào cao nhất thì nhiều nhất.",
          steps: ["Đếm táo: 5", "Đếm cam: 3", "Đếm chuối: 4"],
          quiz: { question: "Quả nào nhiều nhất?", kind: "choose", answer: "Táo" },
        },
        "Mình cùng đếm từng cột nhé!",
        ["Cột táo có 5 quả.", "Cột cam có 3 quả.", "Cột chuối có 4 quả."],
      ),
  },
  {
    keys: [["chuoi thuc an"], ["con", "an gi"], ["an ai"], ["con gi an"]],
    build: () =>
      simple(
        {
          topic: "Con thỏ ăn gì?",
          ageBand: AGE,
          kind: "food_chain",
          keyIdea: "Thỏ ăn cỏ, cáo lại ăn thỏ.",
          steps: ["Cỏ mọc lên", "Thỏ ăn cỏ", "Cáo ăn thỏ"],
          quiz: { question: "Thỏ ăn gì?", kind: "choose", answer: "Cỏ" },
        },
        "Mình cùng xem ai ăn ai nhé!",
        ["Cỏ mọc xanh nhờ nắng và nước.", "Bạn thỏ ăn cỏ.", "Bạn cáo lại ăn thỏ. Đó là chuỗi thức ăn!"],
      ),
  },
];

const NUM_WORDS: Record<string, number> = {
  khong: 0, mot: 1, hai: 2, ba: 3, bon: 4, tu: 4, nam: 5, sau: 6, bay: 7, tam: 8, chin: 9, muoi: 10,
};

function parseNum(tok: string): number | null {
  if (/^\d+$/.test(tok)) return Number(tok);
  return tok in NUM_WORDS ? NUM_WORDS[tok]! : null;
}

function arithmetic(norm: string): MockAnswer | null {
  const m = norm.match(/(\d+|[a-z]+)\s*(cong|\+|tru|-)\s*(\d+|[a-z]+)/);
  if (!m) return null;
  const a = parseNum(m[1]!);
  const b = parseNum(m[3]!);
  if (a === null || b === null || a > 20 || b > 20) return null;
  const plus = m[2] === "cong" || m[2] === "+";
  if (!plus && b > a) return null;
  const r = plus ? a + b : a - b;
  const opWord = plus ? "cộng" : "trừ";
  if (plus) {
    return simple(
      {
        topic: `${a} cộng ${b} bằng mấy?`,
        ageBand: AGE,
        kind: "counting",
        keyIdea: `${a} thêm ${b} là ${r}.`,
        steps: [`Có ${a} quả táo`, `Thêm ${b} quả táo`, `Đếm tất cả: ${r}`],
        data: { a, b, op: "+" },
        quiz: { question: `${a} cộng ${b} bằng mấy?`, kind: "count", answer: String(r) },
      },
      "Mình cùng đếm táo nhé!",
      [`Đây là ${a} quả táo.`, `Annie thêm ${b} quả nữa.`, `Bé đếm tất cả cùng Annie nhé... ${r} quả!`],
      `Vậy ${a} ${opWord} ${b} bằng mấy nhỉ?`,
    );
  }
  return simple(
    {
      topic: `${a} trừ ${b} bằng mấy?`,
      ageBand: "lop1",
      kind: "number_line",
      keyIdea: `Từ ${a} lùi lại ${b} bước là ${r}.`,
      steps: [`Bắt đầu ở số ${a}`, `Lùi lại ${b} bước`, `Dừng ở số ${r}`],
      data: { a, b, op: "-" },
      quiz: { question: `${a} trừ ${b} bằng mấy?`, kind: "count", answer: String(r) },
    },
    "Mình cùng đi trên tia số nhé!",
    [`Mình đứng ở số ${a}.`, `Mình lùi lại ${b} bước.`, `Mình dừng ở số ${r}!`],
    `Vậy ${a} ${opWord} ${b} bằng mấy nhỉ?`,
  );
}

export const MOCK_SAMPLE_QUESTIONS = [
  "Vì sao trời mưa?",
  "3 cộng 2 bằng mấy?",
  "5 trừ 2 bằng mấy?",
  "Con ếch lớn lên thế nào?",
  "Cây lớn lên như thế nào?",
  "Xem đồng hồ thế nào?",
  "Cầu vồng có từ đâu?",
  "Hình tam giác có mấy cạnh?",
  "Chia đều 6 cái kẹo cho 2 bạn",
  "Một nửa là gì?",
  "Số nào lớn hơn, 5 hay 3?",
  "Ghép b với a thành tiếng gì?",
  "Con vật sống ở đâu?",
  "Vật nào dài nhất?",
  "Quả nào nhiều nhất?",
  "Con thỏ ăn gì?",
] as const;

const QUIZ_RE = /^\[Bé chọn: (.+) — (đúng|sai)\]$/;

export function parseQuizMessage(text: string): { choice: string; correct: boolean } | null {
  const m = text.trim().match(QUIZ_RE);
  return m ? { choice: m[1]!, correct: m[2] === "đúng" } : null;
}

/** Sau khi diễn lại cho bé xem: nhờ Annie đọc lại đúng câu đố (một giọng duy nhất). */
export function quizRepeatMessage(question: string): string {
  return `[Hỏi lại: ${question}]`;
}

export function parseQuizRepeat(text: string): string | null {
  return text.trim().match(/^\[Hỏi lại: (.+)\]$/)?.[1] ?? null;
}

export function quizReply(choice: string, correct: boolean): string {
  return correct
    ? `Đúng rồi! Bé chọn ${choice}, chính xác luôn. Bé giỏi quá!`
    : `Gần đúng rồi! Bé chọn ${choice}. Mình cùng xem lại hình một lần nữa, rồi bé thử lại nhé.`;
}

const GREET_RE = /^(xin chao|chao|hello|hi|alo)\b/;

/** Trả lời mẫu cho câu bé hỏi. Không khớp → không có hình, gợi ý câu hỏi mẫu. */
export function matchMockAnswer(text: string): MockAnswer {
  const norm = normalizeVi(text);
  const arith = arithmetic(norm);
  if (arith) return arith;
  for (const e of ENTRIES) {
    if (e.keys.some((group) => group.every((k) => new RegExp(`\\b${k}\\b`).test(norm)))) return e.build(text);
  }
  if (GREET_RE.test(norm)) {
    return { plan: null, intro: "Chào bé! Annie đây. Bé muốn hỏi Annie điều gì nào?", stepLines: [], outro: "" };
  }
  return {
    plan: null,
    intro: "Câu này Annie chưa biết vẽ. Bé thử hỏi Annie: vì sao trời mưa, hay ba cộng hai bằng mấy nhé!",
    stepLines: [],
    outro: "",
  };
}
