import { useId, type ReactNode } from "react";

/** Bộ công cụ vẽ chung cho mọi tranh EduKit (art*.tsx). Quy tắc style: xem art.tsx + docs/design/design-system.md §10. */

const FB = {
  line: "#1F2A44",
  highlight: "#FFFFFF",
  cheek: "#FF8FB1",
  sun: "#FFD43B",
  "sun-shade": "#F5A524",
  sky: "#9AD8FF",
  "sky-shade": "#5BB4F5",
  water: "#5EC2F2",
  "water-shade": "#2F8FDB",
  cloud: "#FFFFFF",
  "cloud-shade": "#D6E2F3",
  "rain-cloud": "#C3D0E6",
  "rain-cloud-shade": "#97A7C4",
  leaf: "#69DB7C",
  "leaf-shade": "#2FA84F",
  frog: "#8CE99A",
  "frog-shade": "#40C057",
  red: "#FF6B6B",
  "red-shade": "#E03E4E",
  orange: "#FFA94D",
  "orange-shade": "#F0802A",
  pink: "#FFA8C5",
  "pink-shade": "#F06595",
  violet: "#B197FC",
  "violet-shade": "#8061E8",
  brown: "#C98B5A",
  "brown-shade": "#9A5F34",
  stone: "#C1C8D4",
  "stone-shade": "#8F99AA",
  cream: "#FFF4D6",
  "cream-shade": "#F2D9A6",
  fur: "#FFCF99",
  "fur-shade": "#E9A565",
  night: "#3B4A7A",
  skin: "#FFD9BF",
  "skin-shade": "#F2B48C",
  hair: "#4A3228",
  "hair-shade": "#2E1E18",
  blue: "#5C8DFF",
  "blue-shade": "#2F5BEA",
  gray: "#E3E7EF",
  "gray-shade": "#AEB6C6",
  dark: "#4A5578",
  "dark-shade": "#2B3450",
} as const;
export type IllColor = keyof typeof FB;

/** Màu minh hoạ từ token `--ek-ill-*` (có fallback). */
export const ill = (n: IllColor) => `var(--ek-ill-${n}, ${FB[n]})`;

export const LINE = ill("line");
export const SW = 2.5;
export const HI = ill("highlight");

export const f = (n: number) => +n.toFixed(2);
/** Đường tròn dạng path (để dùng chung cho Clay). */
export const circleD = (cx: number, cy: number, r: number) => ellipseD(cx, cy, r, r);
export const ellipseD = (cx: number, cy: number, rx: number, ry: number) =>
  `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`;
/** Giọt nước: đỉnh nhọn ở trên, thân tròn. */
export const dropD = (cx: number, cy: number, s: number) =>
  `M${f(cx)} ${f(cy - 9 * s)}C${f(cx + 2 * s)} ${f(cy - 5 * s)} ${f(cx + 5 * s)} ${f(cy - s)} ${f(cx + 5 * s)} ${f(cy + 2 * s)}` +
  `A${f(5 * s)} ${f(5 * s)} 0 0 1 ${f(cx - 5 * s)} ${f(cy + 2 * s)}C${f(cx - 5 * s)} ${f(cy - s)} ${f(cx - 2 * s)} ${f(cy - 5 * s)} ${f(cx)} ${f(cy - 9 * s)}Z`;
export const starD = (cx: number, cy: number, R: number, r: number, points = 5) => {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI / points) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${f(cx + rad * Math.cos(a))} ${f(cy + rad * Math.sin(a))}`);
  }
  return `M${pts.join("L")}Z`;
};
export const CLOUD_D = "M15 46a8.5 8.5 0 0 1 1.2-16.9A12.5 12.5 0 0 1 40 24.5a10 10 0 0 1 9 21.5Z";

export function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" focusable="false" style={{ overflow: "visible" }}>
      {children}
    </svg>
  );
}

/** Khối "đất nặn": nền + bóng lưỡi liềm dưới-phải + viền mực. */
export function Clay({
  d,
  fill,
  shade,
  dx = -2.5,
  dy = -3,
  transform,
  sw = SW,
}: {
  d: string;
  fill: IllColor;
  shade: IllColor;
  dx?: number;
  dy?: number;
  transform?: string;
  sw?: number;
}) {
  const id = `ekc${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <g transform={transform}>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={ill(shade)} />
      <g clipPath={`url(#${id})`}>
        <path d={d} fill={ill(fill)} transform={`translate(${dx} ${dy})`} />
      </g>
      <path d={d} fill="none" stroke={LINE} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
}

/** Nét kép: viền mực bên dưới, màu bên trên (cho tia nắng, cuống, sợi hơi nước…). */
export function Stroke({ d, color, w = 4, transform }: { d: string; color: IllColor; w?: number; transform?: string }) {
  return (
    <g transform={transform} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={LINE} strokeWidth={w + 3.5} />
      <path d={d} stroke={ill(color)} strokeWidth={w} />
    </g>
  );
}

export function Hi({ cx, cy, rx, ry, rot = -30, o = 0.7 }: { cx: number; cy: number; rx: number; ry: number; rot?: number; o?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${rot} ${cx} ${cy})`} fill={HI} opacity={o} />;
}

/** Mặt cười: 2 mắt chấm có đốm sáng, má hồng, miệng cười. */
export function Face({ x, y, gap = 5, r = 2.3, smile = 3, cheeks = true, mouthY }: { x: number; y: number; gap?: number; r?: number; smile?: number; cheeks?: boolean; mouthY?: number }) {
  const my = mouthY ?? y + r + 3;
  return (
    <g>
      {cheeks && (
        <>
          <ellipse cx={x - gap - r - 1} cy={my} rx={r + 0.8} ry={r * 0.7} fill={ill("cheek")} opacity={0.75} />
          <ellipse cx={x + gap + r + 1} cy={my} rx={r + 0.8} ry={r * 0.7} fill={ill("cheek")} opacity={0.75} />
        </>
      )}
      {[-1, 1].map((s) => (
        <g key={s}>
          <circle cx={x + s * gap} cy={y} r={r} fill={LINE} />
          <circle cx={x + s * gap + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill={HI} />
        </g>
      ))}
      {smile > 0 && (
        <path d={`M${x - smile} ${my}q${smile} ${smile * 0.9} ${smile * 2} 0`} fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
      )}
    </g>
  );
}

/** Mắt to tròn (ếch, chim…): tròng trắng + con ngươi. */
export function BigEye({ cx, cy, r = 5 }: { cx: number; cy: number; r?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={HI} stroke={LINE} strokeWidth={2} />
      <circle cx={cx + r * 0.15} cy={cy + r * 0.1} r={r * 0.5} fill={LINE} />
      <circle cx={cx + r * 0.35} cy={cy - r * 0.15} r={r * 0.18} fill={HI} />
    </g>
  );
}

export const mirror = "translate(64 0) scale(-1 1)";
