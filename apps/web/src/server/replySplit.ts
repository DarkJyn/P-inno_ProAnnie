/**
 * Model Gemini trả về: lời Annie, rồi một dòng `<<<PLAN>>>`, rồi JSON VisualPlan.
 * Splitter tách hai phần khi stream về từng mẩu: chữ trước dấu hiệu đi ra ngay,
 * đuôi có thể là đầu của dấu hiệu bị giữ lại tới khi biết chắc.
 */
export const PLAN_MARK = "<<<PLAN>>>";

export interface ReplySplitter {
  /** Trả phần chữ lời Annie đã chắc chắn (có thể rỗng). */
  push(chunk: string): string;
  /** Kết thúc stream: chữ còn giữ lại + JSON thô của plan ("" nếu không có dấu hiệu). */
  end(): { text: string; planRaw: string };
}

export function createReplySplitter(): ReplySplitter {
  let buf = "";
  let planRaw = "";
  let seen = false;
  return {
    push(chunk) {
      if (seen) {
        planRaw += chunk;
        return "";
      }
      buf += chunk;
      const at = buf.indexOf(PLAN_MARK);
      if (at >= 0) {
        const text = buf.slice(0, at);
        planRaw = buf.slice(at + PLAN_MARK.length);
        buf = "";
        seen = true;
        return text;
      }
      let keep = 0;
      for (let k = Math.min(PLAN_MARK.length - 1, buf.length); k > 0; k--) {
        if (PLAN_MARK.startsWith(buf.slice(buf.length - k))) {
          keep = k;
          break;
        }
      }
      const out = buf.slice(0, buf.length - keep);
      buf = buf.slice(buf.length - keep);
      return out;
    },
    end() {
      const text = seen ? "" : buf;
      buf = "";
      return { text, planRaw };
    },
  };
}

/** JSON thô của model → chuỗi đã bỏ code fence / khoảng trắng; "" nếu không có gì. */
export function cleanPlanJSON(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}
