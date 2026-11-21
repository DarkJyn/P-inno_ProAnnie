import { useId, type ReactElement, type ReactNode } from "react";

/**
 * EduKit v2 — bộ tranh vẽ tay kiểu "sách tranh" (picture book) cho các khoá hình hay dùng nhất.
 *
 * Quy tắc style (docs/design/design-system.md §10):
 * - viewBox 64×64, chừa lề ~4px; hình khối tròn trịa, ít chi tiết, đọc rõ ở 36px.
 * - Mỗi khối = màu nền + mảng bóng hình lưỡi liềm phía dưới-phải (màu `-shade`) + vệt sáng trắng phía trên-trái
 *   + viền mực navy `--ek-ill-line` dày 2.5 (cùng nét với Annie). Đường mảnh dùng kỹ thuật "nét kép" (mực bên dưới, màu bên trên).
 * - Sinh vật & thời tiết thân thiện có mặt cười (2 mắt chấm có đốm sáng + má hồng). Đồ vật thì không.
 * - Chỉ dùng token `--ek-ill-*` (có fallback hex), không tải ảnh mạng.
 */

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
} as const;
export type IllColor = keyof typeof FB;

/** Màu minh hoạ từ token `--ek-ill-*` (có fallback). */
export const ill = (n: IllColor) => `var(--ek-ill-${n}, ${FB[n]})`;

const LINE = ill("line");
const SW = 2.5;
const HI = ill("highlight");

const f = (n: number) => +n.toFixed(2);
/** Đường tròn dạng path (để dùng chung cho Clay). */
export const circleD = (cx: number, cy: number, r: number) => ellipseD(cx, cy, r, r);
export const ellipseD = (cx: number, cy: number, rx: number, ry: number) =>
  `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`;
/** Giọt nước: đỉnh nhọn ở trên, thân tròn. */
const dropD = (cx: number, cy: number, s: number) =>
  `M${f(cx)} ${f(cy - 9 * s)}C${f(cx + 2 * s)} ${f(cy - 5 * s)} ${f(cx + 5 * s)} ${f(cy - s)} ${f(cx + 5 * s)} ${f(cy + 2 * s)}` +
  `A${f(5 * s)} ${f(5 * s)} 0 0 1 ${f(cx - 5 * s)} ${f(cy + 2 * s)}C${f(cx - 5 * s)} ${f(cy - s)} ${f(cx - 2 * s)} ${f(cy - 5 * s)} ${f(cx)} ${f(cy - 9 * s)}Z`;
const starD = (cx: number, cy: number, R: number, r: number, points = 5) => {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI / points) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${f(cx + rad * Math.cos(a))} ${f(cy + rad * Math.sin(a))}`);
  }
  return `M${pts.join("L")}Z`;
};
const CLOUD_D = "M15 46a8.5 8.5 0 0 1 1.2-16.9A12.5 12.5 0 0 1 40 24.5a10 10 0 0 1 9 21.5Z";

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" focusable="false" style={{ overflow: "visible" }}>
      {children}
    </svg>
  );
}

/** Khối "đất nặn": nền + bóng lưỡi liềm dưới-phải + viền mực. */
function Clay({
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
function Stroke({ d, color, w = 4, transform }: { d: string; color: IllColor; w?: number; transform?: string }) {
  return (
    <g transform={transform} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={LINE} strokeWidth={w + 3.5} />
      <path d={d} stroke={ill(color)} strokeWidth={w} />
    </g>
  );
}

function Hi({ cx, cy, rx, ry, rot = -30, o = 0.7 }: { cx: number; cy: number; rx: number; ry: number; rot?: number; o?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${rot} ${cx} ${cy})`} fill={HI} opacity={o} />;
}

/** Mặt cười: 2 mắt chấm có đốm sáng, má hồng, miệng cười. */
function Face({ x, y, gap = 5, r = 2.3, smile = 3, cheeks = true, mouthY }: { x: number; y: number; gap?: number; r?: number; smile?: number; cheeks?: boolean; mouthY?: number }) {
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
function BigEye({ cx, cy, r = 5 }: { cx: number; cy: number; r?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={HI} stroke={LINE} strokeWidth={2} />
      <circle cx={cx + r * 0.15} cy={cy + r * 0.1} r={r * 0.5} fill={LINE} />
      <circle cx={cx + r * 0.35} cy={cy - r * 0.15} r={r * 0.18} fill={HI} />
    </g>
  );
}

const mirror = "translate(64 0) scale(-1 1)";

/* -------------------------------------------------------------------------- */

const sun = () => (
  <Svg>
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return <Stroke key={i} d={`M${f(32 + 22 * Math.cos(a))} ${f(32 + 22 * Math.sin(a))}L${f(32 + 28 * Math.cos(a))} ${f(32 + 28 * Math.sin(a))}`} color="sun-shade" w={4} />;
    })}
    <Clay d={circleD(32, 32, 16.5)} fill="sun" shade="sun-shade" />
    <Hi cx={25} cy={23} rx={4.5} ry={2.6} />
    <Face x={32} y={30.5} gap={5.5} />
  </Svg>
);

const cloud = () => (
  <Svg>
    <Clay d={CLOUD_D} fill="cloud" shade="cloud-shade" />
    <Hi cx={27} cy={27} rx={5} ry={2.4} o={1} />
    <Face x={32} y={36} gap={5} r={2.1} />
  </Svg>
);

const rain = () => (
  <Svg>
    {[
      [20, 52],
      [32, 56],
      [44, 52],
    ].map(([x, y]) => (
      <g key={x}>
        <Clay d={dropD(x, y, 0.85)} fill="water" shade="water-shade" sw={2} dx={-1.2} dy={-1.5} />
      </g>
    ))}
    <Clay d={CLOUD_D} fill="rain-cloud" shade="rain-cloud-shade" transform="translate(0 -10)" />
    <Hi cx={27} cy={17} rx={5} ry={2.2} />
    <Face x={32} y={26} gap={5} r={2.1} smile={2.4} />
  </Svg>
);

const waterDrop = () => (
  <Svg>
    <Clay d={dropD(32, 36, 2.6)} fill="water" shade="water-shade" />
    <Hi cx={25.5} cy={36} rx={2.6} ry={5} rot={20} />
    <Face x={33} y={40} gap={4.8} r={2.1} smile={2.6} />
  </Svg>
);

const steam = () => (
  <Svg>
    {[18, 32, 46].map((x, i) => (
      <Stroke key={x} d={`M${x} ${56 - i * 2}c-6-6 6-10 0-16s6-10 0-16`} color="sky" w={5} />
    ))}
  </Svg>
);

const sea = () => (
  <Svg>
    <Clay d="M6 38c6-8 12-8 18 0s12 8 18 0 12-8 16-2V52a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6Z" fill="water" shade="water-shade" />
    <path d="M10 48c4-3 8-3 12 0s8 3 12 0 8-3 12 0" fill="none" stroke={HI} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
    <circle cx={50} cy={22} r={3} fill={HI} stroke={LINE} strokeWidth={2} />
    <circle cx={56} cy={14} r={2} fill={HI} stroke={LINE} strokeWidth={1.8} />
  </Svg>
);

const moon = () => (
  <Svg>
    <Clay d="M40 8A24 24 0 1 0 56 46A19 19 0 0 1 40 8Z" fill="sun" shade="sun-shade" />
    <Hi cx={18} cy={24} rx={2.6} ry={5} rot={25} />
    <path d="M24 32q3 2.6 6 0" fill="none" stroke={LINE} strokeWidth={2.2} strokeLinecap="round" />
    <ellipse cx={23} cy={39} rx={3} ry={2} fill={ill("cheek")} opacity={0.75} />
    <path d="M28 42q3 2.4 6 0" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const star = () => (
  <Svg>
    <Clay d={starD(32, 34, 26, 12.5)} fill="sun" shade="sun-shade" />
    <Hi cx={26} cy={26} rx={3.6} ry={2} />
  </Svg>
);

const sparkle = () => (
  <Svg>
    <Clay d="M28 6C30 22 34 26 50 28C34 30 30 34 28 50C26 34 22 30 6 28C22 26 26 22 28 6Z" fill="sun" shade="sun-shade" />
    <Clay d="M48 38C49 45 51 47 58 48C51 49 49 51 48 58C47 51 45 49 38 48C45 47 47 45 48 38Z" fill="pink" shade="pink-shade" sw={2} dx={-1} dy={-1.2} />
  </Svg>
);

const rainbow = () => (
  <Svg>
    <path d="M15 46A17 17 0 0 1 49 46" fill="none" stroke={LINE} strokeWidth={19} />
    <path d="M10 46A22 22 0 0 1 54 46" fill="none" stroke={ill("red")} strokeWidth={5} />
    <path d="M15 46A17 17 0 0 1 49 46" fill="none" stroke={ill("sun")} strokeWidth={5} />
    <path d="M20 46A12 12 0 0 1 44 46" fill="none" stroke={ill("water")} strokeWidth={5} />
    <Clay d={ellipseD(11, 47, 8, 6)} fill="cloud" shade="cloud-shade" />
    <Clay d={ellipseD(53, 47, 8, 6)} fill="cloud" shade="cloud-shade" />
  </Svg>
);

const snow = () => (
  <Svg>
    {[0, 60, 120].map((deg) => (
      <g key={deg} transform={`rotate(${deg} 32 32)`}>
        <Stroke d="M32 8V56M32 15l-5-5M32 15l5-5M32 49l-5 5M32 49l5 5" color="sky" w={3.5} />
      </g>
    ))}
    <Clay d={circleD(32, 32, 5)} fill="cloud" shade="cloud-shade" sw={2} />
  </Svg>
);

/* ------------------------------- động vật -------------------------------- */

const frog = () => (
  <Svg>
    <Clay d={ellipseD(17, 55, 7, 4)} fill="frog" shade="frog-shade" sw={2} />
    <Clay d={ellipseD(47, 55, 7, 4)} fill="frog" shade="frog-shade" sw={2} />
    <Clay d={circleD(20, 22, 9)} fill="frog" shade="frog-shade" />
    <Clay d={circleD(44, 22, 9)} fill="frog" shade="frog-shade" />
    <Clay d={ellipseD(32, 39, 24, 16)} fill="frog" shade="frog-shade" />
    <ellipse cx={32} cy={47} rx={12} ry={5.5} fill={ill("cream")} opacity={0.85} />
    <Hi cx={18} cy={33} rx={4} ry={2} />
    <BigEye cx={20} cy={22} r={5.2} />
    <BigEye cx={44} cy={22} r={5.2} />
    <ellipse cx={14} cy={38} rx={3.4} ry={2.2} fill={ill("cheek")} opacity={0.75} />
    <ellipse cx={50} cy={38} rx={3.4} ry={2.2} fill={ill("cheek")} opacity={0.75} />
    <path d="M21 37q11 8 22 0" fill="none" stroke={LINE} strokeWidth={2.4} strokeLinecap="round" />
  </Svg>
);

const tadpole = () => (
  <Svg>
    <Stroke d="M30 36c8-7 13 5 18 0s6-6 10-4" color="frog-shade" w={5} />
    <Clay d={ellipseD(22, 35, 14, 12)} fill="frog-shade" shade="leaf-shade" />
    <Hi cx={16} cy={28} rx={3.6} ry={2} />
    <BigEye cx={19} cy={33} r={4} />
    <path d="M17 41q4 3 8 0" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <ellipse cx={28} cy={38} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.8} />
  </Svg>
);

const egg = () => (
  <Svg>
    <Clay d="M32 7C44 7 52 27 52 39A20 19 0 0 1 12 39C12 27 20 7 32 7Z" fill="cream" shade="cream-shade" />
    <Hi cx={24} cy={22} rx={3} ry={6} rot={20} o={0.9} />
    <circle cx={38} cy={26} r={1.8} fill={ill("cream-shade")} />
    <circle cx={42} cy={36} r={1.4} fill={ill("cream-shade")} />
    <circle cx={34} cy={44} r={1.6} fill={ill("cream-shade")} />
  </Svg>
);

const chick = () => (
  <Svg>
    <Stroke d="M26 56v4M38 56v4" color="orange" w={2.5} />
    <Clay d="M30 10c-2-4 2-6 4-3 1-3 5-2 4 2" fill="sun" shade="sun-shade" sw={2} />
    <Clay d={circleD(32, 34, 21)} fill="sun" shade="sun-shade" />
    <Clay d="M14 36c-6 2-8 8-4 10 4 1 8-2 9-6Z" fill="sun" shade="sun-shade" sw={2} />
    <Clay d="M50 36c6 2 8 8 4 10-4 1-8-2-9-6Z" fill="sun" shade="sun-shade" sw={2} />
    <Hi cx={23} cy={22} rx={5} ry={2.6} />
    <Face x={32} y={30} gap={6} r={2.4} smile={0} mouthY={37} />
    <Clay d="M27 36l5 6 5-6Z" fill="orange" shade="orange-shade" sw={2} dx={-1} dy={-1} />
  </Svg>
);

const duck = () => (
  <Svg>
    <Clay d="M8 40c0-8 8-12 20-10 10 2 16 0 22-4 6 4 8 10 6 16-2 8-12 14-26 14C16 56 8 50 8 40Z" fill="sun" shade="sun-shade" />
    <Clay d={circleD(44, 20, 11)} fill="sun" shade="sun-shade" />
    <Clay d="M53 19c6-2 10 0 10 3s-5 5-11 3Z" fill="orange" shade="orange-shade" sw={2} dx={-1} dy={-1} />
    <path d="M36 40c-3-7-14-8-20-3 5 7 14 8 20 3Z" fill={ill("sun-shade")} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
    <path d="M22 40q5 2 10 0" fill="none" stroke={LINE} strokeWidth={1.6} strokeLinecap="round" opacity={0.6} />
    <Hi cx={38} cy={13} rx={3.6} ry={2} />
    <circle cx={46} cy={17} r={2.3} fill={LINE} />
    <circle cx={46.8} cy={16.2} r={0.8} fill={HI} />
    <ellipse cx={42} cy={24} rx={3} ry={1.9} fill={ill("cheek")} opacity={0.75} />
    <path d="M4 58c5-3 9-3 14 0s9 3 14 0 9-3 14 0 9 3 14 0" fill="none" stroke={ill("water-shade")} strokeWidth={3} strokeLinecap="round" />
  </Svg>
);

const fish = () => (
  <Svg>
    <Clay d="M44 32L60 20V44Z" fill="orange-shade" shade="red-shade" />
    <Clay d="M22 20c4-6 12-6 14 0Z" fill="orange-shade" shade="red-shade" sw={2} />
    <Clay d={ellipseD(28, 33, 21, 14)} fill="orange" shade="orange-shade" />
    <path d="M30 26q4 7 0 14M37 26q4 7 0 14" fill="none" stroke={ill("orange-shade")} strokeWidth={2.4} strokeLinecap="round" />
    <Hi cx={19} cy={24} rx={4} ry={2} />
    <BigEye cx={18} cy={30} r={4.2} />
    <path d="M10 38q3 2.5 6 0" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <ellipse cx={22} cy={39} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.85} />
    <circle cx={8} cy={16} r={3} fill={HI} stroke={ill("water-shade")} strokeWidth={2} />
    <circle cx={13} cy={8} r={2} fill={HI} stroke={ill("water-shade")} strokeWidth={1.8} />
  </Svg>
);

const cat = () => (
  <Svg>
    <Clay d="M13 32L14 8L30 19Z" fill="orange" shade="orange-shade" />
    <Clay d="M51 32L50 8L34 19Z" fill="orange" shade="orange-shade" />
    <path d="M17 24l1-10 7 6ZM47 24l-1-10-7 6Z" fill={ill("pink")} />
    <Clay d={ellipseD(32, 36, 21, 19)} fill="orange" shade="orange-shade" />
    <path d="M28 18v6M32 17v7M36 18v6" stroke={ill("orange-shade")} strokeWidth={2.6} strokeLinecap="round" />
    <Hi cx={20} cy={28} rx={4} ry={2} />
    <Face x={32} y={34} gap={7} r={2.5} smile={0} mouthY={43} />
    <path d="M30 39h4l-2 2.4Z" fill={ill("pink-shade")} stroke={LINE} strokeWidth={1.4} strokeLinejoin="round" />
    <path d="M28 44q2 2 4 0q2 2 4 0" fill="none" stroke={LINE} strokeWidth={1.8} strokeLinecap="round" />
    <path d="M6 38l10 1M6 44l10-1M58 38l-10 1M58 44l-10-1" stroke={LINE} strokeWidth={1.6} strokeLinecap="round" />
  </Svg>
);

const dog = () => (
  <Svg>
    <Clay d={ellipseD(32, 35, 19, 18)} fill="fur" shade="fur-shade" />
    <Clay d="M16 18c-8 0-12 12-10 22 1 6 7 6 9 0 2-6 6-14 1-22Z" fill="brown" shade="brown-shade" />
    <Clay d="M48 18c8 0 12 12 10 22-1 6-7 6-9 0-2-6-6-14-1-22Z" fill="brown" shade="brown-shade" />
    <ellipse cx={39} cy={30} rx={6} ry={5} fill={ill("brown")} opacity={0.55} />
    <Clay d={ellipseD(32, 44, 9, 6.5)} fill="cream" shade="cream-shade" sw={2} />
    <Hi cx={24} cy={23} rx={4} ry={2} />
    <Face x={32} y={31} gap={7} r={2.4} smile={0} />
    <ellipse cx={32} cy={41} rx={3.6} ry={2.5} fill={LINE} />
    <path d="M29 46q3 3 6 0" fill="none" stroke={LINE} strokeWidth={1.8} strokeLinecap="round" />
    <path d="M30.5 47.5q1.5 4 3 0" fill={ill("pink-shade")} stroke={LINE} strokeWidth={1.4} />
  </Svg>
);

const bird = () => (
  <Svg>
    <Clay d="M16 36L4 28L7 44Z" fill="sky-shade" shade="water-shade" />
    <Stroke d="M28 52v6M36 52v6" color="orange" w={2.5} />
    <Clay d={circleD(32, 34, 19)} fill="sky" shade="sky-shade" />
    <ellipse cx={34} cy={42} rx={11} ry={8} fill={ill("cream")} opacity={0.9} />
    <path d="M32 40c-3-8-14-9-19-3 4 7 13 8 19 3Z" fill={ill("sky-shade")} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
    <Clay d="M49 28l10 4-10 4Z" fill="sun" shade="sun-shade" sw={2} dx={-1} dy={-1} />
    <Hi cx={24} cy={22} rx={4} ry={2} />
    <circle cx={42} cy={27} r={2.4} fill={LINE} />
    <circle cx={42.8} cy={26.2} r={0.8} fill={HI} />
    <ellipse cx={44} cy={34} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.8} />
  </Svg>
);

const butterfly = () => {
  const wings = (
    <>
      <Clay d="M31 30C22 8 4 10 6 24C8 34 22 34 31 32Z" fill="pink" shade="pink-shade" />
      <Clay d="M31 35C22 36 10 44 15 52C20 58 30 46 31 37Z" fill="violet" shade="violet-shade" />
      <circle cx={16} cy={21} r={3.4} fill={ill("cream")} stroke={LINE} strokeWidth={1.6} />
      <circle cx={20} cy={46} r={2.4} fill={ill("cream")} stroke={LINE} strokeWidth={1.5} />
    </>
  );
  return (
    <Svg>
      {wings}
      <g transform={mirror}>{wings}</g>
      <path d="M30 18c-2-6-6-9-9-9M34 18c2-6 6-9 9-9" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
      <circle cx={21} cy={9} r={2.2} fill={LINE} />
      <circle cx={43} cy={9} r={2.2} fill={LINE} />
      <Clay d={ellipseD(32, 36, 4, 15)} fill="brown" shade="brown-shade" sw={2.2} dx={-1} dy={-1.5} />
      <Clay d={circleD(32, 20, 5.5)} fill="brown" shade="brown-shade" sw={2.2} dx={-1} dy={-1.5} />
      <circle cx={30} cy={19.5} r={1.1} fill={LINE} />
      <circle cx={34} cy={19.5} r={1.1} fill={LINE} />
    </Svg>
  );
};

const caterpillar = () => (
  <Svg>
    {[
      [10, 44, "frog"],
      [19, 40, "leaf"],
      [28, 43, "frog"],
      [37, 40, "leaf"],
    ].map(([x, y, c]) => (
      <g key={x as number}>
        <Stroke d={`M${x} ${(y as number) + 7}v4`} color="leaf-shade" w={2} />
        <Clay d={circleD(x as number, y as number, 7.5)} fill={c as IllColor} shade="leaf-shade" sw={2.2} dx={-1.5} dy={-2} />
      </g>
    ))}
    <path d="M44 24c-1-6-4-9-7-10M52 24c1-6 4-9 7-10" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <circle cx={37} cy={14} r={2.3} fill={ill("red")} stroke={LINE} strokeWidth={1.5} />
    <circle cx={59} cy={14} r={2.3} fill={ill("red")} stroke={LINE} strokeWidth={1.5} />
    <Clay d={circleD(48, 34, 11)} fill="frog" shade="leaf-shade" />
    <Hi cx={43} cy={28} rx={3} ry={1.7} />
    <Face x={49} y={33} gap={4} r={2} smile={2.4} />
  </Svg>
);

const cocoon = () => (
  <Svg>
    <Stroke d="M8 7H56" color="brown" w={4} />
    <path d="M32 8v5" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <Clay d="M32 12C42 16 46 30 43 43C41 52 35 58 32 58C29 58 23 52 21 43C18 30 22 16 32 12Z" fill="leaf" shade="leaf-shade" />
    <path d="M23 28q9 4 18 0M22 38q10 4 20 0M24 48q8 4 16 0" fill="none" stroke={ill("leaf-shade")} strokeWidth={2.4} strokeLinecap="round" />
    <Hi cx={27} cy={22} rx={2} ry={4.5} rot={15} />
    <circle cx={36} cy={33} r={1.6} fill={ill("sun")} stroke={LINE} strokeWidth={1} />
    <circle cx={30} cy={43} r={1.6} fill={ill("sun")} stroke={LINE} strokeWidth={1} />
  </Svg>
);

/* -------------------------------- cây cối -------------------------------- */

const seed = () => (
  <Svg>
    <Clay d="M32 9C45 13 51 30 47 42C43 54 24 57 18 46C12 35 19 13 32 9Z" fill="brown" shade="brown-shade" />
    <path d="M31 17C26 27 26 38 31 49" fill="none" stroke={ill("brown-shade")} strokeWidth={2.6} strokeLinecap="round" />
    <Hi cx={39} cy={21} rx={2.2} ry={5} rot={-25} o={0.55} />
  </Svg>
);

const sprout = () => (
  <Svg>
    <Stroke d="M32 50V30" color="leaf-shade" w={3.5} />
    <Clay d="M32 32C25 20 13 20 9 24C13 33 25 36 32 32Z" fill="leaf" shade="leaf-shade" />
    <Clay d="M32 28C38 15 51 14 56 18C52 28 40 32 32 28Z" fill="leaf" shade="leaf-shade" />
    <Clay d="M8 56C10 46 54 46 56 56Z" fill="brown" shade="brown-shade" />
    <Hi cx={42} cy={21} rx={3} ry={1.4} rot={-20} />
    <circle cx={20} cy={53} r={1.4} fill={ill("brown-shade")} />
    <circle cx={42} cy={52} r={1.4} fill={ill("brown-shade")} />
  </Svg>
);

const plant = () => (
  <Svg>
    <Stroke d="M32 38V16" color="leaf-shade" w={3} />
    <Clay d="M32 30C24 20 14 22 12 26C16 34 26 34 32 30Z" fill="leaf" shade="leaf-shade" />
    <Clay d="M32 24C38 12 50 12 54 16C50 26 40 28 32 24Z" fill="leaf" shade="leaf-shade" />
    <Clay d="M32 18C28 10 30 4 32 3C35 5 36 12 32 18Z" fill="leaf" shade="leaf-shade" sw={2} />
    <Clay d="M18 40H46L42 58H22Z" fill="orange" shade="orange-shade" />
    <Clay d="M14 35H50V42H14Z" fill="orange" shade="orange-shade" />
    <Hi cx={22} cy={46} rx={1.6} ry={4} rot={10} o={0.5} />
  </Svg>
);

const tree = () => (
  <Svg>
    <Clay d="M26 60L29 36H35L38 60Z" fill="brown" shade="brown-shade" />
    <Clay d="M12 34a10 10 0 0 1 7-17a13 13 0 0 1 26 0a10 10 0 0 1 7 17a10 10 0 0 1-11 9H23a10 10 0 0 1-11-9Z" fill="leaf" shade="leaf-shade" />
    <Hi cx={22} cy={16} rx={5} ry={2.6} />
    <Clay d={circleD(22, 32, 3.6)} fill="red" shade="red-shade" sw={2} dx={-1} dy={-1} />
    <Clay d={circleD(41, 26, 3.6)} fill="red" shade="red-shade" sw={2} dx={-1} dy={-1} />
    <Clay d={circleD(36, 37, 3.6)} fill="red" shade="red-shade" sw={2} dx={-1} dy={-1} />
  </Svg>
);

const leaf = () => (
  <Svg>
    <Stroke d="M14 50L6 58" color="leaf-shade" w={3} />
    <Clay d="M12 52C10 30 26 10 56 8C56 36 38 54 12 52Z" fill="leaf" shade="leaf-shade" />
    <path d="M14 50L46 18M24 40L22 28M32 32L31 20M24 40L36 41M32 32L44 32" fill="none" stroke={ill("leaf-shade")} strokeWidth={2.4} strokeLinecap="round" />
    <Hi cx={40} cy={16} rx={4} ry={1.8} rot={-30} />
  </Svg>
);

const flower = () => (
  <Svg>
    <Stroke d="M32 40V60" color="leaf-shade" w={3.5} />
    <Clay d="M32 52C26 42 16 44 14 48C18 54 28 56 32 52Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    {Array.from({ length: 5 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      return <Clay key={i} d={circleD(f(32 + 12 * Math.cos(a)), f(26 + 12 * Math.sin(a)), 8.5)} fill="pink" shade="pink-shade" />;
    })}
    <Clay d={circleD(32, 26, 8)} fill="sun" shade="sun-shade" />
    <Face x={32} y={25} gap={3} r={1.5} smile={2} cheeks={false} />
  </Svg>
);

const root = () => (
  <Svg>
    <Clay d="M4 26H60V54a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6Z" fill="cream-shade" shade="brown" dx={0} dy={-3} />
    <Stroke d="M32 26V8" color="leaf-shade" w={3} />
    <Clay d="M32 14C38 5 48 6 50 9C46 16 38 18 32 14Z" fill="leaf" shade="leaf-shade" sw={2} />
    <Stroke d="M32 26V54M32 34L20 44M32 34L44 42M32 44L24 54M32 44L41 53M20 44L14 46M44 42L50 46" color="brown" w={3} />
  </Svg>
);

const wood = () => (
  <Svg>
    <Clay d="M14 20H46V48H14a6 14 0 0 1 0-28Z" fill="brown" shade="brown-shade" />
    <Clay d={ellipseD(46, 34, 8, 14)} fill="cream-shade" shade="brown" dx={-1} dy={-1} />
    <ellipse cx={46} cy={34} rx={4.5} ry={8.5} fill="none" stroke={ill("brown")} strokeWidth={2} />
    <ellipse cx={46} cy={34} rx={1.6} ry={3} fill={ill("brown")} />
    <path d="M18 28h14M22 40h16" stroke={ill("brown-shade")} strokeWidth={2.4} strokeLinecap="round" />
  </Svg>
);

/* -------------------------------- đồ ăn --------------------------------- */

const apple = () => (
  <Svg>
    <Clay d="M32 20C38 13 56 13 56 32C56 49 43 59 32 55C21 59 8 49 8 32C8 13 26 13 32 20Z" fill="red" shade="red-shade" />
    <Stroke d="M32 20C32 14 34 10 37 7" color="brown" w={3} />
    <Clay d="M35 14C39 5 49 5 52 8C48 15 41 17 35 14Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <Hi cx={18} cy={28} rx={3} ry={6} rot={20} />
  </Svg>
);

const orange = () => (
  <Svg>
    <Clay d={circleD(32, 35, 21)} fill="orange" shade="orange-shade" />
    <Clay d="M32 15C35 7 45 6 48 9C44 15 38 17 32 15Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <circle cx={32} cy={15.5} r={2} fill={ill("leaf-shade")} stroke={LINE} strokeWidth={1.5} />
    <Hi cx={22} cy={27} rx={3} ry={5.5} rot={30} />
    {[
      [40, 30],
      [44, 40],
      [36, 46],
      [26, 42],
    ].map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r={1.1} fill={ill("orange-shade")} />
    ))}
  </Svg>
);

const candy = () => (
  <Svg>
    <Clay d="M21 32L6 21C4 27 4 37 6 43Z" fill="pink-shade" shade="violet-shade" />
    <Clay d="M43 32L58 21C60 27 60 37 58 43Z" fill="pink-shade" shade="violet-shade" />
    <Clay d={circleD(32, 32, 13)} fill="pink" shade="pink-shade" />
    <path d="M24 24q8 8 0 16M32 19q8 13 0 26M40 24q-6 8 0 16" fill="none" stroke={HI} strokeWidth={2.6} strokeLinecap="round" opacity={0.9} />
  </Svg>
);

const cake = () => (
  <Svg>
    <Clay d="M8 32H56V52a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4Z" fill="cream" shade="cream-shade" />
    <path d="M8 44H56" stroke={ill("pink-shade")} strokeWidth={4} />
    <path d="M8 44H56" stroke={LINE} strokeWidth={1.4} opacity={0.35} />
    <Clay d="M8 32a6 6 0 0 1 6-6H50a6 6 0 0 1 6 6v5c-3 4-6 4-9 0-3 5-7 5-10 0-3 4-7 4-10 0-3 5-7 5-10 0-3 4-6 4-9 0Z" fill="pink" shade="pink-shade" />
    <Stroke d="M32 22V14" color="sky" w={3} />
    <Clay d="M32 4C35 8 35 11 32 12C29 11 29 8 32 4Z" fill="sun" shade="orange" sw={1.8} dx={-0.6} dy={-0.6} />
    <Clay d={circleD(20, 23, 3.4)} fill="red" shade="red-shade" sw={2} dx={-1} dy={-1} />
    <Clay d={circleD(44, 23, 3.4)} fill="red" shade="red-shade" sw={2} dx={-1} dy={-1} />
  </Svg>
);

const pizza = () => (
  <Svg>
    <Clay d="M32 60L7 16Q32 4 57 16Z" fill="sun" shade="sun-shade" />
    <Stroke d="M7 16Q32 4 57 16" color="brown" w={5} />
    {[
      [26, 24],
      [39, 26],
      [32, 39],
    ].map(([x, y]) => (
      <Clay key={`${x}`} d={circleD(x, y, 4.2)} fill="red" shade="red-shade" sw={2} dx={-1} dy={-1} />
    ))}
    <circle cx={22} cy={34} r={1.5} fill={ill("leaf-shade")} />
    <circle cx={40} cy={38} r={1.5} fill={ill("leaf-shade")} />
  </Svg>
);

/* -------------------------------- đồ vật -------------------------------- */

const heart = () => (
  <Svg>
    <Clay d="M32 56C14 44 5 33 7 22C9 11 24 8 32 20C40 8 55 11 57 22C59 33 50 44 32 56Z" fill="red" shade="red-shade" />
    <Hi cx={17} cy={21} rx={4.4} ry={2.6} rot={-40} />
  </Svg>
);

const balloon = () => (
  <Svg>
    <path d="M32 48c-4 6 4 8 0 15" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <Clay d="M29 46h6l-3 4Z" fill="red-shade" shade="red-shade" sw={2} />
    <Clay d={ellipseD(32, 26, 17, 20)} fill="red" shade="red-shade" />
    <Hi cx={24} cy={17} rx={3} ry={6} rot={25} />
  </Svg>
);

const clock = () => (
  <Svg>
    <Stroke d="M20 54l-4 5M44 54l4 5" color="night" w={3} />
    <Clay d={circleD(15, 15, 6.5)} fill="sun" shade="sun-shade" sw={2.2} />
    <Clay d={circleD(49, 15, 6.5)} fill="sun" shade="sun-shade" sw={2.2} />
    <Clay d={circleD(32, 36, 21)} fill="red" shade="red-shade" />
    <circle cx={32} cy={36} r={15} fill={ill("cloud")} stroke={LINE} strokeWidth={2} />
    {[0, 90, 180, 270].map((d) => (
      <path key={d} d="M32 23.5v3" transform={`rotate(${d} 32 36)`} stroke={LINE} strokeWidth={2.2} strokeLinecap="round" />
    ))}
    <path d="M32 36V27M32 36l6 4" stroke={LINE} strokeWidth={2.6} strokeLinecap="round" />
    <circle cx={32} cy={36} r={2} fill={LINE} />
    <Hi cx={20} cy={24} rx={3} ry={1.6} rot={-45} />
  </Svg>
);

const stone = () => (
  <Svg>
    <Clay d="M7 46C5 34 15 22 30 22C45 20 59 30 57 44C56 52 45 55 32 55C18 55 8 53 7 46Z" fill="stone" shade="stone-shade" />
    <Hi cx={22} cy={30} rx={6} ry={2.6} rot={-15} />
    <circle cx={38} cy={36} r={1.8} fill={ill("stone-shade")} />
    <circle cx={46} cy={44} r={1.4} fill={ill("stone-shade")} />
    <circle cx={24} cy={44} r={1.5} fill={ill("stone-shade")} />
  </Svg>
);

const glassWater = () => (
  <Svg>
    <path d="M16 9H48L44 55a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4Z" fill={ill("cloud")} />
    <path d="M18.4 27H45.6L43.6 55a4 4 0 0 1-4 3H24.4a4 4 0 0 1-4-3Z" fill={ill("water")} />
    <path d="M19.6 27c4-3 8 3 12.4 0s8 3 13.6 0" fill="none" stroke={ill("water-shade")} strokeWidth={2.2} strokeLinecap="round" />
    <path d="M16 9H48L44 55a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4Z" fill="none" stroke={LINE} strokeWidth={SW} strokeLinejoin="round" />
    <Hi cx={23} cy={20} rx={1.6} ry={6} rot={-4} o={0.95} />
  </Svg>
);

const house = () => (
  <Svg>
    <Clay d="M13 30H51V56H13Z" fill="cream" shade="cream-shade" />
    <Clay d="M6 32L32 8L58 32Z" fill="red" shade="red-shade" />
    <Clay d="M26 40a6 6 0 0 1 12 0V56H26Z" fill="brown" shade="brown-shade" sw={2.2} />
    <Clay d="M41 36H48V43H41Z" fill="sky" shade="sky-shade" sw={2} dx={-1} dy={-1} />
    <circle cx={35} cy={48} r={1.3} fill={LINE} />
  </Svg>
);

const book = () => (
  <Svg>
    <Clay d="M32 16C26 11 16 11 7 14V54C16 51 26 51 32 56Z" fill="sky" shade="sky-shade" />
    <Clay d="M32 16C38 11 48 11 57 14V54C48 51 38 51 32 56Z" fill="sky" shade="sky-shade" />
    <path d="M13 22c5-1 10-1 14 1M13 29c5-1 10-1 14 1M37 23c4-2 9-2 14-1M37 30c4-2 9-2 14-1" fill="none" stroke={HI} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>
);

const tooth = () => (
  <Svg>
    <Clay d="M18 10C24 6 28 10 32 10C36 10 40 6 46 10C55 16 51 30 49 38C47 49 45 56 41 56C36 56 36 44 32 44C28 44 28 56 23 56C19 56 17 49 15 38C13 30 9 16 18 10Z" fill="cloud" shade="cloud-shade" />
    <Hi cx={20} cy={18} rx={2} ry={4.5} rot={15} o={1} />
    <Face x={32} y={25} gap={5.5} r={2.2} />
    <Clay d="M52 6C53 10 54 11 58 12C54 13 53 14 52 18C51 14 50 13 46 12C50 11 51 10 52 6Z" fill="sun" shade="sun-shade" sw={1.8} dx={-0.6} dy={-0.6} />
  </Svg>
);

const lungs = () => (
  <Svg>
    <Clay d="M28 18C18 15 7 29 7 44C7 55 16 58 23 53C29 49 30 40 30 30Z" fill="pink" shade="pink-shade" />
    <Clay d="M36 18C46 15 57 29 57 44C57 55 48 58 41 53C35 49 34 40 34 30Z" fill="pink" shade="pink-shade" />
    <Stroke d="M32 5V24M32 24C30 29 28 31 24 33M32 24C34 29 36 31 40 33" color="cloud-shade" w={4} />
    <Hi cx={14} cy={32} rx={2.2} ry={5} rot={20} />
    <Hi cx={46} cy={28} rx={2} ry={4} rot={-20} o={0.5} />
  </Svg>
);

/* -------------------------------- ký hiệu -------------------------------- */

const ARROW_D = "M32 6L54 30H41V57H23V30H10Z";
const arrowUp = () => (
  <Svg>
    <Clay d={ARROW_D} fill="leaf" shade="leaf-shade" />
    <Hi cx={27} cy={20} rx={1.8} ry={4} rot={40} />
  </Svg>
);
const arrowDown = () => (
  <Svg>
    <g transform="rotate(180 32 32)">
      <Clay d={ARROW_D} fill="sky" shade="sky-shade" dx={2.5} dy={3} />
    </g>
  </Svg>
);
const arrowRight = () => (
  <Svg>
    <g transform="rotate(90 32 32)">
      <Clay d={ARROW_D} fill="sun" shade="sun-shade" dx={-3} dy={2.5} />
    </g>
  </Svg>
);
const plus = () => (
  <Svg>
    <Clay d="M25 8H39V25H56V39H39V56H25V39H8V25H25Z" fill="leaf" shade="leaf-shade" />
  </Svg>
);
const minus = () => (
  <Svg>
    <Clay d="M8 25H56V39H8Z" fill="orange" shade="orange-shade" />
  </Svg>
);

/** Khoá → tranh vẽ v2 (tên trùng khoá PICTURE_CATEGORIES; nguồn "svg:<tên>"). */
export const ART: Record<string, () => ReactElement> = {
  sun,
  cloud,
  rain,
  "water-drop": waterDrop,
  steam,
  sea,
  moon,
  star,
  sparkle,
  rainbow,
  snow,
  frog,
  tadpole,
  egg,
  chick,
  duck,
  fish,
  cat,
  dog,
  bird,
  butterfly,
  caterpillar,
  cocoon,
  chrysalis: cocoon,
  seed,
  sprout,
  plant,
  tree,
  leaf,
  flower,
  root,
  wood,
  apple,
  orange,
  candy,
  cake,
  pizza,
  heart,
  balloon,
  clock,
  stone,
  "glass-water": glassWater,
  house,
  book,
  tooth,
  lungs,
  "arrow-up": arrowUp,
  "arrow-down": arrowDown,
  "arrow-right": arrowRight,
  plus,
  minus,
};
