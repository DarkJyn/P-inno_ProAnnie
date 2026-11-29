/**
 * EduKit v2 "sách tranh": khối dựng chung cho các component (thẻ bước, mũi tên clay, phông nền theo chủ đề,
 * pháo giấy khi đúng) + CSS bổ sung. CSS cũ (shared.tsx) vẫn giữ nguyên; CSS v2 tiêm sau nên ghi đè được.
 */
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { PictureGlyph, normalizePictureKey } from "../pictures";
import { C, Label, cat, str, useEnter, type PictureItem } from "./shared";

/* ------------------------------ thẻ bước ------------------------------- */

/** Thẻ bước v2: nền tô nhạt màu phân loại của bước, hình đặt trên "đĩa" tròn, số thứ tự trong vòng màu. */
export function StepTile({
  item,
  index,
  state,
  size = 64,
  style,
}: {
  item: PictureItem | undefined;
  index: number;
  state: "active" | "dim" | "normal";
  size?: number;
  style?: CSSProperties;
}) {
  const enter = useEnter(index);
  const reduce = useReducedMotion();
  const label = str(item?.label);
  return (
    <motion.div
      className="ek-card ek-step ek-tile"
      data-state={state}
      data-step={index + 1}
      aria-current={state === "active" ? "step" : undefined}
      {...enter}
      animate={{ opacity: 1, scale: state === "active" ? (reduce ? 1 : 1.08) : state === "dim" ? 0.96 : 1, y: 0 }}
      style={{ ["--ek-tile" as string]: cat(index + 1), ...style }}
    >
      <span className="ek-tile-num" aria-hidden="true">
        {index + 1}
      </span>
      <span className="ek-tile-pic">
        <PictureGlyph name={item?.picture} size={size} />
      </span>
      <Label size="sm">{label}</Label>
    </motion.div>
  );
}

/** Mũi tên "đất nặn" ngang (viền mực + ruột màu), `active` thì xanh primary và nhích nhẹ. */
export function ClayArrow({ color, active = false, width = 44 }: { color: string; active?: boolean; width?: number }) {
  return (
    <svg className={`ek-clay-arrow${active ? " ek-nudge" : ""}`} viewBox="0 0 44 28" width={width} height={(width * 28) / 44} aria-hidden="true">
      <path d="M4 14h26M22 5l11 9-11 9" fill="none" stroke={C.ink} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 14h26M22 5l11 9-11 9" fill="none" stroke={active ? C.primary : color} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* --------------------------- phông nền theo chủ đề --------------------------- */

export const BACKDROPS = ["auto", "sky", "garden", "water", "space", "home", "classroom", "none"] as const;
export type Backdrop = (typeof BACKDROPS)[number];
type Theme = Exclude<Backdrop, "auto">;

const THEME_KEYS: Record<Exclude<Theme, "none">, string[]> = {
  sky: ["sun", "cloud", "rain", "steam", "rainbow", "snow", "water-drop", "wind", "thunder", "lightning", "hot-day", "cold-day", "umbrella", "bird", "plane", "balloon"],
  water: ["sea", "fish", "frog", "tadpole", "duck", "whale", "turtle", "boat", "ship", "glass-water", "ice"],
  garden: ["seed", "sprout", "plant", "tree", "leaf", "flower", "root", "sunflower", "rice", "butterfly", "caterpillar", "cocoon", "chrysalis", "bee", "ant", "snail", "apple", "orange", "mango", "egg", "chicken", "chick", "cow", "buffalo", "pig", "rabbit", "wood", "stone", "mushroom", "palm-tree", "cactus", "carrot", "corn", "grass", "worm", "mouse", "snake", "eagle", "fox"],
  space: ["moon", "star", "night", "earth", "rocket", "sunrise", "sparkle"],
  home: ["house", "bed", "toothbrush", "tooth", "soap", "family", "baby", "grandma", "grandpa", "adult", "boy", "girl", "heart", "lungs", "brain", "eye", "ear", "nose", "mouth", "hand", "foot", "sleep", "sneeze", "sick", "cake", "milk", "rice-bowl", "bread", "cat", "dog", "clock", "calendar", "lantern"],
  classroom: ["book", "pencil", "crayon", "school", "backpack", "block", "coin", "ball", "circle", "square", "triangle", "rectangle", "plus", "minus", "candy", "cookie", "gift", "lightbulb", "magnet", "ruler"],
};
const KEY_THEME = new Map<string, Exclude<Theme, "none">>();
for (const [t, ks] of Object.entries(THEME_KEYS)) for (const k of ks) if (!KEY_THEME.has(k)) KEY_THEME.set(k, t as Exclude<Theme, "none">);

const PICTURE_PROPS = new Set(["picture", "icon", "item", "center", "badge", "name", "hopper"]);

/** Gom mọi khoá hình trong cây prop (đang stream dở cũng được). */
export function collectPictureKeys(node: unknown, out: string[] = [], depth = 0): string[] {
  if (depth > 6 || node == null) return out;
  if (Array.isArray(node)) {
    for (const x of node) collectPictureKeys(x, out, depth + 1);
  } else if (typeof node === "object") {
    const o = node as Record<string, unknown>;
    const props = o.type === "element" && o.props && typeof o.props === "object" ? (o.props as Record<string, unknown>) : o;
    for (const [k, v] of Object.entries(props)) {
      if (PICTURE_PROPS.has(k) && typeof v === "string") out.push(normalizePictureKey(v));
      else if (v && typeof v === "object") collectPictureKeys(v, out, depth + 1);
    }
  }
  return out;
}

/** Chọn chủ đề nền: icon tiêu đề nặng ×3, các hình con ×1. Không khớp → "warm" (nền kem trơn). */
export function pickBackdrop(icon: unknown, children: unknown, requested?: unknown): Theme | "warm" {
  if (typeof requested === "string" && requested !== "auto" && (BACKDROPS as readonly string[]).includes(requested)) return requested as Theme;
  const score = new Map<string, number>();
  const add = (k: string, w: number) => {
    const t = KEY_THEME.get(k);
    if (t) score.set(t, (score.get(t) ?? 0) + w);
  };
  if (typeof icon === "string") add(normalizePictureKey(icon), 3);
  for (const k of collectPictureKeys(children)) add(k, 1);
  let best: string | null = null;
  let bestScore = 0;
  for (const [t, s] of score) if (s > bestScore) [best, bestScore] = [t, s];
  return (best as Theme | null) ?? "warm";
}

const bd = (name: string, fb: string) => `var(--ek-backdrop-${name}, ${fb})`;

/** Phông nền trang trí rất nhạt phía sau Scene (aria-hidden, không nhận chạm). */
export function SceneBackdrop({ theme }: { theme: Theme | "warm" }) {
  if (theme === "none") return null;
  const sky = bd("sky", "#E3F3FF");
  const ground = bd("ground", "#E6F7DF");
  const water = bd("water", "#DFF5F9");
  const space = bd("space", "#EBE7FF");
  const warm = bd("warm", "#FFF0D9");
  const cloud = (x: number, y: number, s: number) => (
    <path
      key={`${x}-${y}`}
      d={`M${x} ${y}a${9 * s} ${9 * s} 0 0 1 ${3 * s}-${17 * s}a${13 * s} ${13 * s} 0 0 1 ${24 * s}-${4 * s}a${10 * s} ${10 * s} 0 0 1 ${9 * s} ${21 * s}Z`}
      fill={C.surface}
      opacity={0.9}
    />
  );
  let art: ReactNode = null;
  switch (theme) {
    case "sky":
      art = (
        <>
          <rect width="400" height="300" fill={sky} />
          <circle cx="360" cy="40" r="46" fill={C.surface} opacity={0.55} />
          {cloud(24, 64, 1.4)}
          {cloud(250, 40, 1)}
          {cloud(318, 250, 1.2)}
        </>
      );
      break;
    case "garden":
      art = (
        <>
          <rect width="400" height="300" fill={sky} opacity={0.6} />
          <path d="M0 250C80 222 150 236 210 250S340 228 400 240V300H0Z" fill={ground} />
          <path d="M0 272C90 256 190 268 260 276S360 264 400 270V300H0Z" fill={ground} opacity={0.9} />
          {[30, 120, 300, 370].map((x) => (
            <path key={x} d={`M${x} 262q2-10 6-14M${x + 6} 262q1-12 -2-18M${x + 10} 262q3-8 8-10`} fill="none" stroke={cat(4)} strokeWidth={3} strokeLinecap="round" opacity={0.35} />
          ))}
          {cloud(300, 54, 1)}
        </>
      );
      break;
    case "water":
      art = (
        <>
          <rect width="400" height="300" fill={sky} opacity={0.5} />
          <path d="M0 236c33-14 67-14 100 0s67 14 100 0 67-14 100 0 67 14 100 0V300H0Z" fill={water} />
          <path d="M0 262c33-12 67-12 100 0s67 12 100 0 67-12 100 0 67 12 100 0V300H0Z" fill={water} />
          {[
            [40, 210, 5],
            [360, 196, 7],
            [330, 170, 4],
          ].map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} fill="none" stroke={cat(6)} strokeWidth={2} opacity={0.3} />
          ))}
        </>
      );
      break;
    case "space":
      art = (
        <>
          <rect width="400" height="300" fill={space} />
          {[
            [30, 40],
            [90, 250],
            [200, 24],
            [350, 70],
            [372, 230],
            [150, 280],
          ].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 7}q1.5 5.5 7 7q-5.5 1.5-7 7q-1.5-5.5-7-7q5.5-1.5 7-7Z`} fill={cat(7)} opacity={0.28} />
          ))}
          <path d="M352 120a26 26 0 1 0 22 34a20 20 0 1 1-22-34Z" fill={C.surface} opacity={0.6} />
        </>
      );
      break;
    case "home":
      art = (
        <>
          <rect width="400" height="300" fill={warm} />
          {Array.from({ length: 48 }, (_, i) => (
            <circle key={i} cx={((i % 8) * 52 + (Math.floor(i / 8) % 2) * 26 + 12) % 400} cy={Math.floor(i / 8) * 44 + 16} r={3} fill={C.accent} opacity={0.16} />
          ))}
          <rect y="262" width="400" height="38" fill="var(--ek-ill-cream-shade, #F2D9A6)" opacity={0.35} />
        </>
      );
      break;
    case "classroom":
      art = (
        <>
          <rect width="400" height="300" fill="var(--ek-color-surface-raised, #FFFDF7)" />
          {Array.from({ length: 14 }, (_, i) => (
            <path key={`h${i}`} d={`M0 ${i * 22 + 10}H400`} stroke={cat(6)} strokeWidth={1} opacity={0.13} />
          ))}
          {Array.from({ length: 19 }, (_, i) => (
            <path key={`v${i}`} d={`M${i * 22 + 10} 0V300`} stroke={cat(6)} strokeWidth={1} opacity={0.08} />
          ))}
          <path d="M32 0V300" stroke={C.accent} strokeWidth={2} opacity={0.3} />
        </>
      );
      break;
    default:
      art = null;
  }
  if (!art) return null;
  return (
    <svg className="ek-backdrop" data-backdrop={theme} viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {art}
    </svg>
  );
}

/* ------------------------------ phép tính ------------------------------ */

const OPS = new Set(["+", "-", "×", ":", "=", ">", "<"]);

/** Phép tính dạng "thẻ số": "5 - 2 = 3" → [5] − [2] = [3]. textContent giữ nguyên chuỗi gốc (có dấu cách). */
export function Equation({ text }: { text: string }) {
  const parts = text.split(" ").filter(Boolean);
  return (
    <span className="ek-eq" data-ek-equation="">
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? " " : ""}
          {OPS.has(p) ? (
            <span className="ek-eq-op">{p}</span>
          ) : (
            <span className="ek-eq-chip" data-unknown={p === "?" ? "true" : undefined}>
              {p}
            </span>
          )}
        </Fragment>
      ))}
    </span>
  );
}

/* ----------------------------- pháo giấy ------------------------------- */

const CONFETTI = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2 + (i % 2 ? 0.2 : 0);
  const d = 70 + (i % 4) * 18;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d - 30, rot: (i % 2 ? 1 : -1) * (120 + i * 20), c: (i % 8) + 1, star: i % 3 === 0 };
});

/** Pháo giấy nổ từ giữa phần tử cha (cần position:relative). Reduced-motion → không render (dùng sao tĩnh có sẵn). */
export function ConfettiBurst() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <span className="ek-confetti" aria-hidden="true" data-ek-confetti="">
      {CONFETTI.map((p, i) => (
        <motion.span
          key={i}
          initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 40], scale: 1, opacity: [1, 1, 0], rotate: p.rot }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: p.star ? 18 : 10,
            height: p.star ? 18 : 14,
            marginLeft: p.star ? -9 : -5,
            marginTop: p.star ? -9 : -7,
            borderRadius: p.star ? 0 : 4,
            background: p.star ? undefined : cat(p.c),
            border: p.star ? undefined : `2px solid ${C.ink}`,
          }}
        >
          {p.star ? <PictureGlyph name="star" size={18} /> : null}
        </motion.span>
      ))}
    </span>
  );
}

/* --------------------------------- CSS --------------------------------- */

const S = C.surface;
const INK_A = (a: number) => `rgb(31 42 68 / ${a})`;

export const EDUKIT_V2_CSS = `
.ek-scene{position:relative;isolation:isolate;overflow:hidden}
.ek-scene>.ek-backdrop{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.ek-scene-head{position:relative}
.ek-scene-icon{flex:none;width:68px;height:68px;border-radius:999px;background:${S};display:flex;align-items:center;justify-content:center;
  box-shadow:0 4px 0 ${INK_A(0.1)},0 8px 18px ${INK_A(0.08)};border:3px solid color-mix(in srgb,${C.secondary} 55%,${S})}
.ek-panel{border:3px solid ${INK_A(0.06)}}
.ek-tile{--ek-tile:${cat(6)};background:color-mix(in srgb,var(--ek-tile) 13%,${S});border:3px solid color-mix(in srgb,var(--ek-tile) 60%,${S});
  border-radius:24px;padding:16px 10px 12px;gap:6px;box-shadow:0 5px 0 color-mix(in srgb,var(--ek-tile) 40%,transparent);
  transition:background-color var(--ek-motion-base,260ms),border-color var(--ek-motion-base,260ms),box-shadow var(--ek-motion-base,260ms)}
.ek-tile-pic{display:flex;align-items:center;justify-content:center;border-radius:999px;padding:7px;
  background:radial-gradient(circle at 50% 40%,${S} 0 58%,color-mix(in srgb,var(--ek-tile) 26%,${S}) 59% 100%);
  box-shadow:inset 0 -4px 0 color-mix(in srgb,var(--ek-tile) 30%,transparent);transition:filter var(--ek-motion-base,260ms),opacity var(--ek-motion-base,260ms)}
.ek-tile-num{position:absolute;top:-15px;left:-11px;min-width:36px;height:36px;padding:0 6px;border-radius:999px;background:${S};
  border:3px solid var(--ek-tile);color:${C.ink};font-family:var(--ek-font-display,inherit);font-weight:800;font-size:19px;line-height:1;
  display:flex;align-items:center;justify-content:center;box-shadow:0 2px 0 ${INK_A(0.12)}}
.ek-tile[data-state="active"]{background:${S};border-color:${C.primary};z-index:2;
  box-shadow:0 0 0 6px color-mix(in srgb,${C.primary} 18%,transparent),0 14px 26px ${INK_A(0.18)}}
.ek-tile[data-state="active"] .ek-tile-num{background:${C.primary};color:${C.onPrimary};border-color:${S}}
.ek-tile[data-state="active"]::after{content:"";position:absolute;inset:-10px;border-radius:30px;border:3px solid ${C.primary};pointer-events:none;
  animation:ek-pulse 1.8s var(--ek-motion-ease-out,ease-out) infinite}
.ek-tile[data-state="dim"]{background:${S};border-color:${INK_A(0.08)};box-shadow:none}
.ek-tile[data-state="dim"] .ek-tile-pic{filter:saturate(.45);opacity:.68}
.ek-tile[data-state="dim"] .ek-label{color:${C.inkSoft}}
.ek-tile[data-state="dim"] .ek-tile-num{border-color:${INK_A(0.16)};color:${C.inkSoft}}
@keyframes ek-pulse{0%{opacity:.6;transform:scale(.97)}70%,100%{opacity:0;transform:scale(1.07)}}
.ek-clay-arrow{flex:none;overflow:visible}
.ek-nudge{animation:ek-nudge 1.2s ease-in-out infinite}
@keyframes ek-nudge{0%,100%{transform:translateX(0)}50%{transform:translateX(5px)}}
.ek-flow{stroke-dasharray:3 5;animation:ek-flow 1.1s linear infinite}
.ek-flow-once{stroke-dasharray:3 5;animation:ek-flow 1.1s linear 3}
@keyframes ek-flow{to{stroke-dashoffset:-16}}
.ek-tray{display:grid;gap:8px;padding:12px;border-radius:24px;background:color-mix(in srgb,${C.secondary} 10%,${S});
  border:3px solid color-mix(in srgb,${C.secondary} 45%,${S});box-shadow:inset 0 -5px 0 color-mix(in srgb,${C.secondary} 18%,transparent);max-width:min(100%,440px)}
.ek-tray[data-tens="true"]{grid-template-columns:repeat(5,auto)}
.ek-tray:not([data-tens="true"]){grid-auto-flow:column}
.ek-tray .ek-tap{background:${S}}
.ek-tap[aria-pressed="true"]{border-color:${C.secondary};background:color-mix(in srgb,${C.secondary} 22%,${S})}
.ek-eq{display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center}
.ek-eq-chip{min-width:64px;height:72px;padding:0 14px;border-radius:20px;background:${S};border:3px solid ${INK_A(0.1)};box-shadow:0 4px 0 ${INK_A(0.1)};
  display:inline-flex;align-items:center;justify-content:center;font-family:var(--ek-font-display,inherit);font-weight:800;font-size:var(--ek-font-size-2xl,44px);line-height:1}
.ek-eq-chip[data-unknown="true"]{background:color-mix(in srgb,${C.accent} 25%,${S});border-color:${C.accent};border-style:dashed}
.ek-eq-op{font-family:var(--ek-font-display,inherit);font-weight:800;font-size:var(--ek-font-size-2xl,44px);color:${C.inkSoft};line-height:1}
.ek-plate{position:relative;border-radius:999px;background:${S};
  box-shadow:inset 0 0 0 7px color-mix(in srgb,var(--ek-tile) 30%,${S}),inset 0 0 0 10px ${S},0 5px 0 ${INK_A(0.1)},0 10px 18px ${INK_A(0.08)}}
.ek-choice .ek-choice-pic{display:flex;align-items:center;justify-content:center;border-radius:999px;padding:4px;background:color-mix(in srgb,${C.secondary} 14%,${S})}
.ek-choice[data-result="wrong"] .ek-choice-pic{filter:saturate(.4)}
.ek-road{background:var(--ek-color-bg-sunk,#FFF1D6);box-shadow:inset 0 -4px 0 rgb(31 42 68 / .06);
  background-image:repeating-linear-gradient(90deg,${S} 0 16px,transparent 16px 30px);background-size:100% 4px;background-position:center;background-repeat:no-repeat}
.ek-tl-node[data-state="dim"] .ek-tl-pic{filter:saturate(.45);opacity:.68}
.ek-tl-node[data-state="active"] .ek-tile-num{background:${C.primary};color:${C.onPrimary};border-color:${S}}
.ek-confetti{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:5}
.ek-callout-dot{transition:r var(--ek-motion-base,260ms)}
.ek-tagdot{width:14px;height:14px;border-radius:999px;flex:none;border:2.5px solid ${C.ink}}
@media (prefers-reduced-motion:reduce){.ek-tile[data-state="active"]::after{display:none}.ek-nudge,.ek-flow,.ek-flow-once{animation:none!important}}
`;

export function EdukitV2Styles() {
  return (
    <style href="proannie-edukit-v2" precedence="default">
      {EDUKIT_V2_CSS}
    </style>
  );
}
