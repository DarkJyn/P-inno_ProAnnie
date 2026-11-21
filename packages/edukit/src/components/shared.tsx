import { z } from "zod";
import { motion, useReducedMotion, type Transition } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { PictureGlyph } from "../pictures";

/** CSS variable với fallback (W1 định nghĩa giá trị thật trong theme/tokens.css). */
export const color = (name: string, fb: string) => `var(--ek-color-${name}, ${fb})`;

export const C = {
  bg: color("bg", "#FFF8EC"),
  surface: color("surface", "#FFFFFF"),
  ink: color("ink", "#1F2A44"),
  inkSoft: color("ink-soft", "#4A5578"),
  primary: color("primary", "#2F5BEA"),
  onPrimary: color("on-primary", "#FFFFFF"),
  secondary: color("secondary", "#FFC93C"),
  accent: color("accent", "#FF8FB1"),
  accentStrong: color("accent-strong", "#E0457B"),
  success: color("success", "#15803D"),
  warning: color("warning", "#F59E0B"),
  danger: color("danger", "#D92D20"),
  focus: color("focus", "#8B3DFF"),
} as const;

const CAT_FB = ["#FF6B6B", "#FFA94D", "#FFD43B", "#69DB7C", "#38D9A9", "#4DABF7", "#9775FA", "#F783AC"];
/** Màu phân loại 1..8 (vòng lại nếu vượt). */
export const cat = (i: number) => {
  const n = ((Math.max(1, Math.floor(i || 1)) - 1) % 8) + 1;
  return color(`cat-${n}`, CAT_FB[n - 1]);
};

/** Chuỗi an toàn từ prop có thể đang stream dở / sai kiểu. */
export const str = (v: unknown, fb = ""): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : fb);
/** Số an toàn, kẹp trong [min, max]. */
export const num = (v: unknown, fb: number, min = -Infinity, max = Infinity): number => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb;
};
export const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v.filter((x) => x != null) as T[]) : []);

/** Một mục có hình + nhãn ngắn — dùng chung cho bước, sự kiện, nhãn. */
export const pictureItem = z.object({
  label: z.string().describe("Vietnamese label, max 6 words"),
  picture: z.string().optional().describe("Picture key, e.g. \"sun\""),
});
export type PictureItem = z.infer<typeof pictureItem>;

/**
 * Khung chứa hẹp hơn `threshold` px? (ResizeObserver; không có RO — SSR/jsdom — thì coi là rộng.)
 * Dùng để đổi bố cục vòng/nhãn quanh hình sang dạng lưới gọn trên phone (< ~440px).
 */
export function useNarrow<T extends HTMLElement>(threshold: number): [RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? el.clientWidth;
      if (w > 0) setNarrow(w < threshold);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [threshold]);
  return [ref, narrow];
}

/** Thời lượng & easing dùng chung (đọc từ token nếu có ở CSS; JS dùng hằng số tương đương). */
export const MOTION = {
  enter: { type: "spring", stiffness: 420, damping: 26, mass: 0.8 } satisfies Transition,
  stagger: 0.09,
};

export function useEnter(index = 0) {
  const reduce = useReducedMotion();
  if (reduce) return { initial: false as const, animate: { opacity: 1, scale: 1, y: 0 } };
  return {
    initial: { opacity: 0, scale: 0.85, y: 14 },
    animate: { opacity: 1, scale: 1, y: 0 },
    transition: { ...MOTION.enter, delay: Math.min(index, 12) * MOTION.stagger },
  };
}

let tapToHearSuppressed = false;

/**
 * App gọi khi giọng Annie (voice) bắt đầu/ngừng nói: trong lúc đó "chạm để nghe" bị bỏ qua
 * để hai giọng không chồng nhau (và không `cancel()` mất giọng Annie ở chế độ mock dùng speechSynthesis).
 */
export function setTapToHearSuppressed(suppressed: boolean) {
  tapToHearSuppressed = suppressed;
}

/** "count" = bé chạm đếm đồ vật (đọc số); "label" = bé chạm nhãn (đọc tên). */
export type SpeakKind = "count" | "label";
export type Speaker = (text: string, kind: SpeakKind) => void;

let speaker: Speaker | null = null;

/**
 * App cắm "loa" cho chạm-để-nghe, để mọi lời nói dùng CHUNG một giọng với Annie
 * (EduKit không tự chọn giọng trình duyệt). null = chỉ phản hồi bằng hình, không phát tiếng.
 */
export function setSpeaker(s: Speaker | null) {
  speaker = s;
}

/** Chuyển lời chạm-để-nghe cho loa của app. Không bao giờ throw. */
export function speak(text: string, kind: SpeakKind) {
  if (tapToHearSuppressed || !speaker || !text) return;
  try {
    speaker(text, kind);
  } catch {
    /* loa lỗi → bỏ qua, hình vẫn phản hồi */
  }
}

/** Nhãn ngắn (≤ 6 từ theo quy tắc prompt). */
export function Label({ children, size = "md", style }: { children: ReactNode; size?: "sm" | "md" | "lg"; style?: CSSProperties }) {
  if (children == null || children === "") return null;
  return (
    <span className={`ek-label ek-label-${size}`} style={style}>
      {children}
    </span>
  );
}

/** Thẻ hình + nhãn, có trạng thái focus (active/dim/normal) và số thứ tự bước. */
export function StepCard({
  item,
  index,
  state,
  numbered = true,
  size = 72,
  style,
}: {
  item: PictureItem | undefined;
  index: number;
  state: "active" | "dim" | "normal";
  numbered?: boolean;
  size?: number;
  style?: CSSProperties;
}) {
  const enter = useEnter(index);
  const reduce = useReducedMotion();
  const label = str(item?.label);
  return (
    <motion.div
      className="ek-card ek-step"
      data-state={state}
      data-step={index + 1}
      aria-current={state === "active" ? "step" : undefined}
      {...enter}
      animate={{
        opacity: state === "dim" ? 0.45 : 1,
        scale: state === "active" ? (reduce ? 1 : 1.08) : state === "dim" ? 0.96 : 1,
        y: 0,
      }}
      style={style}
    >
      {numbered && <span className="ek-badge" aria-hidden="true">{index + 1}</span>}
      <PictureGlyph name={item?.picture} size={size} />
      <Label size="sm">{label}</Label>
    </motion.div>
  );
}

/** Mũi tên ngang giữa các bước. */
export function ArrowRight({ active = false }: { active?: boolean }) {
  return (
    <svg className="ek-arrow" viewBox="0 0 40 24" width="40" height="24" aria-hidden="true">
      <path
        d="M2 12h30M24 4l10 8-10 8"
        fill="none"
        stroke={active ? C.primary : C.inkSoft}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Khung chung cho mỗi hình con trong Scene. */
export function Panel({ children, label, kind, style }: { children: ReactNode; label?: string; kind: string; style?: CSSProperties }) {
  return (
    <section className="ek-panel" data-ek={kind} aria-label={label || undefined} style={style}>
      {label ? (
        <div className="ek-panel-title">
          <Label size="md">{label}</Label>
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** CSS của component EduKit — tiêm một lần bằng <style precedence> (React 19 tự hoist + khử trùng). */
export const EDUKIT_CSS = `
.ek-scene{--ek-touch:64px;font-family:var(--ek-font-body,"Baloo 2","Nunito",system-ui,sans-serif);color:${C.ink};background:${C.bg};
  border-radius:var(--ek-radius-lg,28px);padding:var(--ek-space-5,24px);display:flex;flex-direction:column;gap:var(--ek-space-5,24px);
  box-sizing:border-box;width:100%;max-width:1040px;margin:0 auto;-webkit-tap-highlight-color:transparent}
.ek-scene *,.ek-scene *::before,.ek-scene *::after{box-sizing:border-box}
.ek-scene-head{display:flex;align-items:center;gap:var(--ek-space-3,12px)}
.ek-scene-title{font-family:var(--ek-font-display,"Baloo 2","Nunito",system-ui,sans-serif);font-size:var(--ek-font-size-2xl,32px);font-weight:800;line-height:1.15;margin:0}
.ek-scene-body{display:flex;flex-direction:column;gap:var(--ek-space-5,24px)}
.ek-panel{background:${C.surface};border-radius:var(--ek-radius-lg,28px);box-shadow:var(--ek-shadow-md,0 6px 0 rgba(45,42,50,.08),0 12px 28px rgba(45,42,50,.10));
  padding:var(--ek-space-5,24px);display:flex;flex-direction:column;align-items:center;gap:var(--ek-space-4,16px);position:relative}
.ek-panel-title{text-align:center}
.ek-label{font-weight:700;line-height:1.2;text-align:center;overflow-wrap:anywhere}
.ek-label-sm{font-size:var(--ek-font-size-md,18px)}
.ek-label-md{font-size:var(--ek-font-size-lg,22px)}
.ek-label-lg{font-size:var(--ek-font-size-xl,28px)}
.ek-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:var(--ek-space-3,12px)}
.ek-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:var(--ek-space-2,8px);min-width:var(--ek-touch);min-height:var(--ek-touch);
  padding:var(--ek-space-3,12px);border-radius:var(--ek-radius-md,20px);background:${C.surface};border:3px solid rgba(45,42,50,.10);
  box-shadow:var(--ek-shadow-sm,0 3px 0 rgba(45,42,50,.10))}
.ek-step{width:clamp(104px,22vw,150px)}
.ek-card[data-state="active"]{border-color:${C.primary};box-shadow:var(--ek-shadow-pop,0 0 0 6px rgba(47,91,234,.22),0 10px 24px rgba(47,91,234,.28))}
.ek-badge{position:absolute;top:-12px;left:-12px;min-width:34px;height:34px;padding:0 6px;border-radius:var(--ek-radius-pill,999px);background:${C.secondary};color:${C.ink};
  font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;border:3px solid ${C.surface}}
.ek-card[data-state="active"] .ek-badge{background:${C.primary};color:${C.onPrimary}}
.ek-tap{appearance:none;font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;min-width:var(--ek-touch);min-height:var(--ek-touch);
  border-radius:var(--ek-radius-md,20px);border:3px solid rgba(45,42,50,.12);background:${C.surface};padding:var(--ek-space-2,8px);
  display:inline-flex;align-items:center;justify-content:center;gap:var(--ek-space-2,8px);position:relative;
  box-shadow:var(--ek-shadow-sm,0 4px 0 rgba(45,42,50,.12));transition:transform var(--ek-motion-fast,150ms) var(--ek-motion-ease-out,ease-out),box-shadow var(--ek-motion-fast,150ms)}
.ek-tap:active{transform:translateY(3px) scale(.97);box-shadow:0 1px 0 rgba(45,42,50,.12)}
.ek-tap:focus-visible{outline:4px solid ${C.focus};outline-offset:3px}
.ek-tap[disabled]{cursor:default}
.ek-tap[aria-pressed="true"]{border-color:${C.secondary};background:color-mix(in srgb,${C.secondary} 14%,${C.surface})}
.ek-count-badge{position:absolute;top:-10px;right:-10px;min-width:30px;height:30px;border-radius:999px;background:${C.accent};color:${C.ink};font-weight:800;
  font-size:17px;display:flex;align-items:center;justify-content:center;border:3px solid ${C.surface}}
.ek-big-num{font-family:var(--ek-font-display,"Baloo 2",system-ui,sans-serif);font-size:var(--ek-font-size-3xl,44px);font-weight:800;line-height:1;min-width:1.2em;text-align:center}
.ek-op{font-size:var(--ek-font-size-3xl,44px);font-weight:800;color:${C.inkSoft};padding:0 var(--ek-space-2,8px)}
.ek-group{display:flex;flex-wrap:wrap;justify-content:center;gap:var(--ek-space-2,8px);padding:var(--ek-space-3,12px);border-radius:var(--ek-radius-lg,28px);
  border:3px dashed rgba(45,42,50,.18);max-width:min(100%,380px)}
.ek-crossed{opacity:.4}
.ek-crossed::after{content:"";position:absolute;left:10%;right:10%;top:50%;height:5px;border-radius:4px;background:${C.danger};transform:rotate(-35deg)}
.ek-arrow{flex:none}
.ek-shake{animation:ek-shake .42s var(--ek-motion-ease-out,ease-out)}
@keyframes ek-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
.ek-dash{stroke-dasharray:6 6;animation:ek-dash 1.4s linear 3}
@keyframes ek-dash{to{stroke-dashoffset:-48}}
.ek-quiz-choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:var(--ek-space-3,12px);width:100%;max-width:720px}
.ek-choice{min-height:88px;font-size:var(--ek-font-size-xl,26px);font-weight:800;flex-direction:column}
.ek-choice[data-result="correct"]{border-color:${C.success};background:color-mix(in srgb,${C.success} 16%,${C.surface})}
.ek-choice[data-result="wrong"]{border-color:${C.danger};background:color-mix(in srgb,${C.danger} 10%,${C.surface})}
.ek-choice[data-result="picked"]{border-color:${C.primary};background:color-mix(in srgb,${C.primary} 12%,${C.surface})}
.ek-result-icon{position:absolute;top:-14px;right:-14px;width:40px;height:40px}
.ek-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (max-width:560px){.ek-scene{padding:var(--ek-space-3,12px)}.ek-panel{padding:var(--ek-space-3,14px)}.ek-scene-title{font-size:var(--ek-font-size-xl,26px)}}
@media (prefers-reduced-motion:reduce){.ek-scene *{animation:none!important;transition:none!important}}
`;

export function EdukitStyles() {
  // React 19: <style href precedence> được hoist vào <head> và khử trùng theo href.
  return (
    <style href="proannie-edukit-components" precedence="default">
      {EDUKIT_CSS}
    </style>
  );
}
