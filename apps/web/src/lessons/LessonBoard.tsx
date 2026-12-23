"use client";
/**
 * Hình của bài, không chữ: món đồ cần chuẩn bị, hình gấp giấy biến đổi theo bước, hoặc tranh thay cho Annie 3D.
 * Bài gấp giấy gộp nhiều bước hình vào một bước của bé → chạy lần lượt từ sau bước trước tới `show.step`.
 */
import { useEffect, useRef, useState } from "react";
import { PictureGlyph } from "@proannie/edukit";
import { finalizeGuide } from "@/howto/finalize";
import { CAT_GUIDE, HOUSE_GUIDE } from "@/howto/drawGuides";
import { HowtoStage } from "@/howto/HowtoStage";
import { STAR_GUIDE } from "@/howto/mockGuides";
import type { HowtoGuide } from "@/howto/schema";
import type { PlayerState } from "./player";
import type { LessonDemo } from "./useLesson";

const RAW = { star: STAR_GUIDE, cat: CAT_GUIDE, house: HOUSE_GUIDE } as const;
const cache = new Map<string, HowtoGuide | null>();
function guideById(id: string): HowtoGuide | null {
  if (!cache.has(id)) cache.set(id, id in RAW ? finalizeGuide(RAW[id as keyof typeof RAW]) : null);
  return cache.get(id) ?? null;
}

const FOLD_MS = 1500;
const FOLD_SLOW_MS = 2600;
const REST_MS = 350;

export interface LessonBoardProps {
  state: PlayerState;
  demo: LessonDemo | null;
  onDemoEnd: (cue: number) => void;
}

export function LessonBoard({ state, demo, onDemoEnd }: LessonBoardProps) {
  const { lesson, phase, part, index } = state;
  if (phase === "intro") return <Picture name={lesson.picture} />;
  if (phase === "ending" || phase === "share") return <Picture name={lesson.picture} glad />;
  if (part === "material") {
    const m = lesson.materials[index]!;
    const g = m.guide && guideById(m.guide.guideId);
    if (!g) return <Picture name={m.picture} adult={m.adult} />;
    return (
      <div className="pa-lesson">
        <HowtoStage guide={g} step={m.guide!.step} />
        {m.adult ? <AdultBadge /> : null}
      </div>
    );
  }
  const step = lesson.steps[index];
  if (!step) return <Picture name={lesson.picture} />;
  const guide = step.show.type === "guide" ? guideById(step.show.guideId) : null;
  if (step.show.type !== "guide" || !guide) return <Picture name={step.picture} adult={step.adult} />;
  const prev = lesson.steps[index - 1]?.show;
  const from = prev?.type === "guide" ? prev.step + 1 : 0;
  return (
    <div className="pa-lesson" data-draw={step.show.guideId !== "star" || undefined}>
      <Folding guide={guide} from={from} to={step.show.step} demo={demo} onDemoEnd={onDemoEnd} />
      {step.adult ? <AdultBadge /> : null}
    </div>
  );
}

function Picture({ name, adult, glad }: { name: string; adult?: boolean; glad?: boolean }) {
  return (
    <div className="pa-lesson">
      <div className="pa-lesson-pic" data-glad={glad || undefined} key={name} aria-hidden="true">
        <PictureGlyph name={name} size={320} />
      </div>
      {adult ? <AdultBadge /> : null}
    </div>
  );
}

/** Hình người lớn cạnh bài: bước này cần ba mẹ. */
function AdultBadge() {
  return (
    <span className="pa-lesson-adult" role="img" aria-label="Bước này cần ba mẹ">
      <PictureGlyph name="family" size={72} />
    </span>
  );
}

function Folding({ guide, from, to, demo, onDemoEnd }: { guide: HowtoGuide; from: number; to: number; demo: LessonDemo | null; onDemoEnd: (cue: number) => void }) {
  const [at, setAt] = useState({ step: to, t: 1 });
  const end$ = useRef(onDemoEnd);
  end$.current = onDemoEnd;
  const cue = demo?.cue ?? null;
  const slow = demo?.slow ?? false;
  // Mỗi lần làm mẫu dựng lại hình để nét vẽ chạy lại từ đầu; nói câu khác (demo = null) thì giữ nguyên hình.
  const shown = useRef(0);
  if (cue !== null) shown.current = cue;

  useEffect(() => {
    if (cue === null) {
      setAt({ step: to, t: 1 });
      return;
    }
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const fold = slow ? FOLD_SLOW_MS : FOLD_MS;
    const count = to - from + 1;
    const total = count * (fold + REST_MS);
    let raf = 0;
    let begin: number | null = null;
    if (still) setAt({ step: to, t: 1 });
    else {
      const frame = (now: number) => {
        begin ??= now;
        const ms = now - begin;
        const i = Math.min(count - 1, Math.floor(ms / (fold + REST_MS)));
        const t = Math.min(1, (ms - i * (fold + REST_MS)) / fold);
        setAt({ step: from + i, t });
        if (ms < total) raf = requestAnimationFrame(frame);
      };
      setAt({ step: from, t: 0 });
      raf = requestAnimationFrame(frame);
    }
    // Kết thúc bằng đồng hồ, không bằng khung hình: máy giật hay tab ẩn vẫn đi tiếp.
    const timer = setTimeout(() => {
      cancelAnimationFrame(raf);
      setAt({ step: to, t: 1 });
      end$.current(cue);
    }, total);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [guide, from, to, cue, slow]);

  return <HowtoStage key={shown.current} guide={guide} step={at.step} t={at.t} />;
}
