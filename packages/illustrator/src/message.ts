import type { AgeBand, VisualPlan } from "@proannie/contracts";

const AGE_LABEL: Record<AgeBand, string> = {
  "5-6": "bé 5–6 tuổi (mẫu giáo)",
  lop1: "học sinh lớp 1",
  lop2: "học sinh lớp 2",
};

/** Describe a VisualPlan for the Illustrator model (Vietnamese content, strict output rules). */
export function buildUserMessage(plan: VisualPlan): string {
  const lines: string[] = [
    "Vẽ MỘT hình minh họa bằng OpenUI Lang cho kế hoạch sau.",
    "",
    `Chủ đề: ${plan.topic}`,
    `Độ tuổi: ${AGE_LABEL[plan.ageBand] ?? plan.ageBand}`,
    `Dạng hình (kind): ${plan.kind}`,
    `Ý chính: ${plan.keyIdea}`,
  ];
  if (plan.steps?.length) {
    lines.push(`Các bước (${plan.steps.length} bước, đánh số đúng thứ tự 1..${plan.steps.length}):`);
    plan.steps.forEach((s, i) => lines.push(`  ${i + 1}. ${s}`));
  }
  if (plan.data && Object.keys(plan.data).length) {
    lines.push(`Số liệu gợi ý: ${JSON.stringify(plan.data)}`);
  }
  if (plan.quiz) {
    lines.push(
      `Câu đố cuối hình (Quiz): "${plan.quiz.question}" — dạng ${plan.quiz.kind}, đáp án đúng: "${plan.quiz.answer}"`,
    );
  }
  lines.push(
    "",
    "Yêu cầu đầu ra:",
    "- CHỈ xuất chương trình OpenUI Lang, dòng đầu tiên là `root = Scene(...)`.",
    "- Không markdown, không code fence (```), không giải thích trước hoặc sau.",
    "- Nhãn tiếng Việt có dấu, mỗi nhãn tối đa 6 từ, đúng kiến thức.",
    plan.quiz ? "- Đặt Quiz ở cuối Scene, dùng đúng câu hỏi và đáp án ở trên." : "- Không thêm Quiz.",
  );
  return lines.join("\n");
}
