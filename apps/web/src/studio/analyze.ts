/** Phân tích thuần (test được) cho Inspector: thành phần dùng, bước trong lời giải, và các phép "kiểm chứng khả thi". */
import type { Turn } from "./useStudio";

/** Bỏ nội dung chuỗi "…" để không nhận nhầm `Tên(` trong câu chữ. */
function stripStrings(src: string): string {
  return src.replace(/"(?:[^"\\\n]|\\.)*"?/g, '""');
}

export interface ComponentCount {
  name: string;
  count: number;
}

/** Các `Component(` xuất hiện trong chương trình OpenUI Lang, theo thứ tự xuất hiện đầu tiên. */
export function componentUsage(program: string): ComponentCount[] {
  const counts = new Map<string, number>();
  for (const m of stripStrings(program).matchAll(/\b([A-Z][A-Za-z0-9]*)\s*\(/g)) {
    counts.set(m[1]!, (counts.get(m[1]!) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => ({ name, count }));
}

/**
 * Component chính mà hình THẬT dùng (phần tử đầu trong Scene), đọc từ chương trình chứ không suy từ `plan.kind`:
 * một kind có thể vẽ bằng component khác (vd. `cycle` → Diorama) hoặc rơi về hình dự phòng.
 * Định nghĩa cuối cùng thắng (giống parser). Chưa đủ để biết thì trả null.
 */
export function mainComponent(program: string): string | null {
  const src = stripStrings(program);
  const roots = [...src.matchAll(/^[ \t]*root\s*=\s*Scene\(\s*""\s*,\s*\[\s*([A-Za-z_][A-Za-z0-9_]*)\s*([(,\]])/gm)];
  const root = roots[roots.length - 1];
  if (!root) return null;
  const name = root[1]!;
  if (root[2] === "(") return name; // viết thẳng: Scene("…", [Cycle(…)])
  let found: string | null = null;
  for (const m of src.matchAll(/^[ \t]*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Z][A-Za-z0-9]*)\s*\(/gm)) if (m[1] === name) found = m[2]!;
  return found;
}

export type ReplyBlock = { type: "p"; text: string } | { type: "steps"; items: string[] };

const STEP_RE = /^\s*\d+[.)]\s+(.+?)\s*$/;

/** Tách lời Annie thành đoạn văn và danh sách bước đánh số (dòng "1. …"). */
export function parseReply(reply: string): ReplyBlock[] {
  const blocks: ReplyBlock[] = [];
  const push = (b: ReplyBlock) => {
    const last = blocks[blocks.length - 1];
    if (b.type === "steps" && last?.type === "steps") last.items.push(...b.items);
    else blocks.push(b);
  };
  for (const raw of reply.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const step = STEP_RE.exec(line);
    if (step) push({ type: "steps", items: [step[1]!] });
    else push({ type: "p", text: line });
  }
  return blocks;
}

export function replySteps(reply: string): string[] {
  return parseReply(reply).flatMap((b) => (b.type === "steps" ? b.items : []));
}

export interface ParseSummary {
  errors: number;
  unresolved: number;
  incomplete: boolean;
  hasRoot: boolean;
  statements: number;
}

export type ProofStatus = "pass" | "fail" | "pending";

export interface ProofItem {
  id: "stream" | "syntax" | "library" | "interactive" | "steps" | "compact";
  label: string;
  detail: string;
  status: ProofStatus;
}

const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${n} ms`);

/**
 * Sáu phép kiểm chứng "OpenUI dùng được cho giáo dục", tính từ dữ liệu thật của lượt hỏi.
 * `known` = tên component trong thư viện EduKit.
 */
export function buildProof(turn: Turn, parse: ParseSummary | null, known: ReadonlySet<string>): ProofItem[] {
  const { t, plan, program } = turn;
  const finished = turn.stage === "done";
  const usage = componentUsage(program);
  const unknown = usage.filter((u) => !known.has(u.name)).map((u) => u.name);
  const noPicture = plan === null;
  const na = (id: ProofItem["id"], label: string): ProofItem => ({ id, label, detail: "Câu hỏi này không cần hình", status: "pass" });

  const items: ProofItem[] = [];

  items.push(
    noPicture
      ? na("stream", "Hình hiện dần, không chờ trọn")
      : {
          id: "stream",
          label: "Hình hiện dần, không chờ trọn",
          status: t.uiAt === undefined ? "pending" : "pass",
          detail:
            t.uiAt === undefined
              ? "Đang chờ mẩu mã đầu tiên…"
              : finished && t.doneAt !== undefined
                ? `Nét đầu sau ${ms(t.uiAt)}, vẽ xong sau ${ms(t.doneAt)}`
                : `Nét đầu sau ${ms(t.uiAt)}, đang vẽ tiếp…`,
        },
  );

  items.push(
    noPicture
      ? na("syntax", "Mã hợp lệ, không có lỗi")
      : !finished || !parse
        ? { id: "syntax", label: "Mã hợp lệ, không có lỗi", status: "pending", detail: "Kiểm tra khi vẽ xong…" }
        : parse.errors === 0 && parse.unresolved === 0 && !parse.incomplete && parse.hasRoot
          ? { id: "syntax", label: "Mã hợp lệ, không có lỗi", status: "pass", detail: `${parse.statements} câu lệnh, 0 lỗi, 0 tham chiếu thiếu` }
          : {
              id: "syntax",
              label: "Mã hợp lệ, không có lỗi",
              status: "fail",
              detail: `${parse.errors} lỗi, ${parse.unresolved} tham chiếu thiếu${parse.incomplete ? ", bị cắt dở" : ""}`,
            },
  );

  items.push(
    noPicture
      ? na("library", "Chỉ dùng thành phần EduKit")
      : usage.length === 0
        ? { id: "library", label: "Chỉ dùng thành phần EduKit", status: "pending", detail: "Đang chờ mã…" }
        : unknown.length === 0
          ? { id: "library", label: "Chỉ dùng thành phần EduKit", status: "pass", detail: `${usage.length} loại component, 0 thành phần lạ` }
          : { id: "library", label: "Chỉ dùng thành phần EduKit", status: "fail", detail: `Thành phần lạ: ${unknown.join(", ")}` },
  );

  const last = turn.quiz[turn.quiz.length - 1];
  items.push(
    noPicture || (finished && !/\bQuiz\s*\(|\bDiorama\s*\(.*\{\s*question\s*:/.test(program))
      ? { id: "interactive", label: "Bấm trong hình, app nhận sự kiện", status: "pass", detail: "Hình này không có câu đố" }
      : last
        ? {
            id: "interactive",
            label: "Bấm trong hình, app nhận sự kiện",
            status: "pass",
            detail: `Nhận “${last.choice}” → ${last.correct === null ? "câu hỏi mở" : last.correct ? "đúng" : "sai"}`,
          }
        : { id: "interactive", label: "Bấm trong hình, app nhận sự kiện", status: "pending", detail: "Thử bấm một đáp án trong hình" },
  );

  const wanted = plan?.steps?.length;
  const spoken = replySteps(turn.reply).length;
  items.push(
    noPicture || !wanted
      ? na("steps", "Số bước khớp lời giải")
      : !finished
        ? { id: "steps", label: "Số bước khớp lời giải", status: "pending", detail: "So khớp khi xong…" }
        : spoken === wanted
          ? { id: "steps", label: "Số bước khớp lời giải", status: "pass", detail: `Lời giải ${spoken} bước = kế hoạch ${wanted} bước` }
          : { id: "steps", label: "Số bước khớp lời giải", status: "fail", detail: `Lời giải ${spoken} bước, kế hoạch ${wanted} bước` },
  );

  items.push(
    noPicture
      ? na("compact", "Mã ngắn hơn giao diện rất nhiều")
      : turn.domBytes && finished && program.length
        ? (() => {
            const ratio = turn.domBytes / program.length;
            return {
              id: "compact" as const,
              label: "Mã ngắn hơn giao diện rất nhiều",
              status: ratio >= 5 ? ("pass" as const) : ("fail" as const),
              detail: `${program.length} ký tự mã → ${(turn.domBytes / 1024).toFixed(1)} KB HTML (gấp ${Math.round(ratio)} lần)`,
            };
          })()
        : { id: "compact", label: "Mã ngắn hơn giao diện rất nhiều", status: "pending", detail: "Đo khi vẽ xong…" },
  );

  return items;
}
