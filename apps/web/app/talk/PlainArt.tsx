"use client";
/** Tranh cho giao diện không có 3D: bé chưa biết chữ vẫn thấy câu chuyện và biết nút nào là gì. Dùng tranh SVG của EduKit. */
import type { VisualPlan } from "@proannie/contracts";
import { PictureGlyph } from "@proannie/edukit";
import { propOf, type StageChoice } from "@proannie/edukit/stage";

/** Từ tách nghĩa trong câu bước, để "Hơi nước bay lên" ra tranh hơi nước. */
function picturesOf(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/[,.;:]| và | rồi | thành | làm | bay | rơi /)) {
    const key = propOf(part);
    if (key && !out.includes(key)) out.push(key);
  }
  return out.slice(0, 3);
}

export function MenuArt({ name }: { name: string }) {
  return (
    <span aria-hidden="true">
      <PictureGlyph name={name} size={56} />
    </span>
  );
}

export function ChoiceArt({ choice }: { choice: StageChoice }) {
  const name = choice.prop ?? propOf(choice.label);
  return name ? <MenuArt name={name} /> : null;
}

/** Tranh của bước Annie đang kể (chưa có bước nào thì theo tên chủ đề). */
export function StepArt({ plan, step }: { plan: VisualPlan; step: number | null }) {
  const text = (step !== null ? plan.steps?.[step - 1] : plan.steps?.join(". ")) ?? plan.topic;
  const names = picturesOf(text);
  if (!names.length) return null;
  return (
    <div className="dk-plain-art" role="img" aria-label={text}>
      {names.map((n) => (
        <PictureGlyph key={n} name={n} size={112} />
      ))}
    </div>
  );
}
