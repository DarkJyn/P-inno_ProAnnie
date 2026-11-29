import type { ReactElement } from "react";
import { Clay, HI, Hi, LINE, Stroke, Svg, SW, circleD, dropD, f, ill, starD } from "./kit";
import type { IllColor } from "./kit";

/** Tranh SVG nhóm "people" — cùng style với art.tsx (xem kit.tsx). Khoá trùng PICTURE_CATEGORIES. */

/* --------------------------------- người --------------------------------- */
/*
 * Mỗi người vẽ trong hệ toạ độ riêng: tâm đầu (0,0), bán kính đầu 15. `k` co giãn cả người,
 * nét viền được bù (SW / k) để mọi người trong tranh cùng độ dày nét mực.
 */

type HairStyle = "boy" | "girl" | "baby" | "man" | "woman" | "grandma" | "grandpa";

function Person({
  x,
  y,
  k = 1,
  hair,
  shirt,
  adult = false,
  bottom = 60,
}: {
  x: number;
  y: number;
  k?: number;
  hair: HairStyle;
  shirt: IllColor;
  adult?: boolean;
  bottom?: number;
}) {
  const sw = SW / k;
  const dx = -2.5 / k;
  const dy = -3 / k;
  const lw = 2 / k;
  const B = f((bottom - y) / k);
  const shade = `${shirt}-shade` as IllColor;
  const gray = hair === "grandma" || hair === "grandpa";
  const hc: IllColor = gray ? "gray" : "hair";
  const hs: IllColor = gray ? "gray-shade" : "hair-shade";
  const C = (p: { d: string; fill: IllColor; shade: IllColor; thin?: boolean }) => (
    <Clay d={p.d} fill={p.fill} shade={p.shade} sw={p.thin ? sw * 0.8 : sw} dx={p.thin ? dx * 0.5 : dx} dy={p.thin ? dy * 0.5 : dy} />
  );
  const shoulderTop = adult ? 15 : 12;
  const W = adult ? 24 : hair === "baby" ? 17 : 21;
  const shirtD = `M${-W} ${B}C${-W} ${shoulderTop + 7} ${-W * 0.6} ${shoulderTop} 0 ${shoulderTop}C${W * 0.6} ${shoulderTop} ${W} ${shoulderTop + 7} ${W} ${B}Z`;

  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      {/* tóc phía sau */}
      {hair === "girl" && (
        <>
          <C d={circleD(-13, -13, 5.5)} fill="hair" shade="hair-shade" />
          <C d={circleD(13, -13, 5.5)} fill="hair" shade="hair-shade" />
          <C d="M-17 4C-19 -12 -9 -18.5 0 -18.5C9 -18.5 19 -12 17 4L17.5 10C16 14 12 14 11 11L-11 11C-12 14 -16 14 -17.5 10Z" fill="hair" shade="hair-shade" />
        </>
      )}
      {hair === "woman" && (
        <C d="M-17.5 2C-19 -13 -9 -18.5 0 -18.5C9 -18.5 19 -13 17.5 2L19 22C17 26 12 26 10 22L-10 22C-12 26 -17 26 -19 22Z" fill="hair" shade="hair-shade" />
      )}
      {hair === "grandma" && (
        <>
          <C d={circleD(0, -19, 6.5)} fill="gray" shade="gray-shade" />
          <C d="M-17 4C-18.5 -11 -9 -17.5 0 -17.5C9 -17.5 18.5 -11 17 4L16 9L-16 9Z" fill="gray" shade="gray-shade" />
        </>
      )}

      {/* cổ + áo */}
      {adult && <C d="M-5 6V18H5V6Z" fill="skin" shade="skin-shade" />}
      <C d={shirtD} fill={shirt} shade={shade} />
      {adult && <path d={`M-6 ${shoulderTop}L0 ${shoulderTop + 7}L6 ${shoulderTop}`} fill={ill("cloud")} stroke={LINE} strokeWidth={lw} strokeLinejoin="round" />}
      {hair === "boy" && <path d={`M-6 ${shoulderTop + 0.5}Q0 ${shoulderTop + 6} 6 ${shoulderTop + 0.5}`} fill="none" stroke={LINE} strokeWidth={lw} strokeLinecap="round" />}
      {hair === "girl" && <path d={`M-6 ${shoulderTop + 0.3}Q0 ${shoulderTop + 7} 6 ${shoulderTop + 0.3}Z`} fill={ill("cloud")} stroke={LINE} strokeWidth={lw} strokeLinejoin="round" />}
      {hair === "baby" && <C d={`M-8 ${shoulderTop + 1}Q0 ${shoulderTop + 13} 8 ${shoulderTop + 1}Z`} fill="cream" shade="cream-shade" thin />}
      {gray && (
        <>
          <circle cx={0} cy={shoulderTop + 8} r={1.4} fill={LINE} />
          <circle cx={0} cy={shoulderTop + 13} r={1.4} fill={LINE} />
        </>
      )}

      {/* tai + đầu */}
      <C d={circleD(-15, 2, 3.6)} fill="skin" shade="skin-shade" thin />
      <C d={circleD(15, 2, 3.6)} fill="skin" shade="skin-shade" thin />
      <C d={circleD(0, 0, 15)} fill="skin" shade="skin-shade" />

      {/* tóc phía trước */}
      {(hair === "boy" || hair === "man") && (
        <C
          d={
            hair === "boy"
              ? "M-15.6 2C-17 -10 -9 -17.5 0 -17.5C9 -17.5 17 -10 15.6 2C14 -3 12 -6 9 -7.5C5 -4.5 -3 -4.5 -7 -8C-11 -6 -14 -3 -15.6 2Z"
              : "M-15.4 -1C-16 -11 -9 -17 0 -17C9 -17 16 -11 15.4 -1C13 -6 10 -9 6 -9.5C1 -9.5 -6 -8 -10 -10.5C-13 -7 -14.5 -4 -15.4 -1Z"
          }
          fill="hair"
          shade="hair-shade"
        />
      )}
      {hair === "boy" && <path d="M1 -17.5q1 -4.5 5.5 -4.5" fill="none" stroke={LINE} strokeWidth={lw * 1.1} strokeLinecap="round" />}
      {(hair === "girl" || hair === "woman") && (
        <C d="M-15.5 1C-16.5 -11 -8 -15.8 0 -15.8C8 -15.8 16.5 -11 15.5 1C12 -4 8 -7 3 -7C4 -5 4 -4 3 -3C-1 -7 -10 -6 -15.5 1Z" fill="hair" shade="hair-shade" />
      )}
      {hair === "girl" && <C d={starD(10, -11, 6, 2.8)} fill="sun" shade="sun-shade" thin />}
      {hair === "grandma" && (
        <C d="M-15.5 1C-16.5 -11 -8 -15.8 0 -15.8C8 -15.8 16.5 -11 15.5 1C13 -5 7 -8.5 0 -8.5C-7 -8.5 -13 -5 -15.5 1Z" fill="gray" shade="gray-shade" />
      )}
      {hair === "grandpa" && (
        <>
          <C d="M-16 6C-18.5 -2 -16 -9 -11 -11C-11 -6 -12 -1 -13 6Z" fill="gray" shade="gray-shade" thin />
          <C d="M16 6C18.5 -2 16 -9 11 -11C11 -6 12 -1 13 6Z" fill="gray" shade="gray-shade" thin />
        </>
      )}
      {hair === "baby" && <path d="M-1 -15c-2 -4 3 -7.5 5.5 -4.5" fill="none" stroke={LINE} strokeWidth={lw * 1.1} strokeLinecap="round" />}

      {/* vệt sáng */}
      {hair === "grandpa" || hair === "baby" ? <Hi cx={-7} cy={-9} rx={3.6} ry={2} /> : <Hi cx={-9} cy={-11} rx={3} ry={1.6} o={0.45} />}

      {/* mặt */}
      <ellipse cx={-9.5} cy={6} rx={3.2} ry={2} fill={ill("cheek")} opacity={0.75} />
      <ellipse cx={9.5} cy={6} rx={3.2} ry={2} fill={ill("cheek")} opacity={0.75} />
      {[-1, 1].map((s) => (
        <g key={s}>
          <circle cx={s * 5.2} cy={1.5} r={hair === "baby" ? 2.5 : 2.1} fill={LINE} />
          <circle cx={s * 5.2 + 0.8} cy={0.7} r={0.75} fill={HI} />
        </g>
      ))}
      {(hair === "grandma" || hair === "grandpa") && (
        <g fill="none" stroke={LINE} strokeWidth={lw * 0.9}>
          <circle cx={-5.2} cy={1.5} r={4.3} />
          <circle cx={5.2} cy={1.5} r={4.3} />
          <path d="M-0.9 1.5h1.8" />
        </g>
      )}
      {hair === "grandpa" ? (
        <>
          <C d="M0 6.5C-3 5 -8 6 -8.5 9C-5 10.5 -2 9.5 0 8.5C2 9.5 5 10.5 8.5 9C8 6 3 5 0 6.5Z" fill="cloud" shade="cloud-shade" thin />
          <path d="M-2.5 11.6q2.5 1.8 5 0" fill="none" stroke={LINE} strokeWidth={lw} strokeLinecap="round" />
        </>
      ) : hair === "baby" ? (
        <path d="M-2.5 7.2q2.5 2.6 5 0" fill="none" stroke={LINE} strokeWidth={lw} strokeLinecap="round" />
      ) : (
        <path d="M-3.4 6.8q3.4 3.4 6.8 0" fill="none" stroke={LINE} strokeWidth={lw} strokeLinecap="round" />
      )}
    </g>
  );
}

const baby = () => (
  <Svg>
    <Person x={32} y={29} k={1.18} hair="baby" shirt="sky" />
  </Svg>
);
const boy = () => (
  <Svg>
    <Person x={32} y={29} hair="boy" shirt="blue" />
  </Svg>
);
const girl = () => (
  <Svg>
    <Person x={32} y={29} hair="girl" shirt="red" />
  </Svg>
);
const adult = () => (
  <Svg>
    <Person x={32} y={25} k={0.95} hair="man" shirt="leaf" adult />
  </Svg>
);
const grandma = () => (
  <Svg>
    <Person x={32} y={30} k={0.95} hair="grandma" shirt="violet" adult />
  </Svg>
);
const grandpa = () => (
  <Svg>
    <Person x={32} y={27} k={0.98} hair="grandpa" shirt="brown" adult />
  </Svg>
);
const family = () => (
  <Svg>
    <Person x={18} y={21} k={0.68} hair="man" shirt="blue" adult />
    <Person x={46} y={22} k={0.66} hair="woman" shirt="violet" adult />
    <Person x={32} y={39} k={0.6} hair="girl" shirt="red" />
  </Svg>
);

/* ------------------------------- cảm xúc --------------------------------- */

const FACE_C = { x: 32, y: 34, r: 24 };
function FaceBase({ cx = FACE_C.x, cy = FACE_C.y, r = FACE_C.r }: { cx?: number; cy?: number; r?: number }) {
  return (
    <>
      <Clay d={circleD(cx, cy, r)} fill="skin" shade="skin-shade" />
      <Hi cx={cx - r * 0.45} cy={cy - r * 0.55} rx={4.5} ry={2.4} />
    </>
  );
}
const ln = { fill: "none", stroke: LINE, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Eye = ({ x, y, r = 2.6 }: { x: number; y: number; r?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={LINE} />
    <circle cx={x + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill={HI} />
  </g>
);
const Cheeks = ({ y, gap = 14, color = "cheek" as IllColor, o = 0.75, rx = 4 }: { y: number; gap?: number; color?: IllColor; o?: number; rx?: number }) => (
  <>
    <ellipse cx={32 - gap} cy={y} rx={rx} ry={rx * 0.6} fill={ill(color)} opacity={o} />
    <ellipse cx={32 + gap} cy={y} rx={rx} ry={rx * 0.6} fill={ill(color)} opacity={o} />
  </>
);

const happy = () => (
  <Svg>
    <FaceBase />
    <Cheeks y={39} />
    <path d="M19 31q5-6 10 0M35 31q5-6 10 0" {...ln} strokeWidth={2.8} />
    <path d="M21 38Q32 54 43 38Z" fill={LINE} stroke={LINE} strokeWidth={2.4} strokeLinejoin="round" />
    <path d="M26 44.5Q32 50 38 44.5Q32 41.5 26 44.5Z" fill={ill("red")} />
  </Svg>
);

const sad = () => (
  <Svg>
    <FaceBase />
    <Cheeks y={39} o={0.5} />
    <path d="M18 25l8-3M46 25l-8-3" {...ln} />
    <Eye x={23} y={31} />
    <Eye x={41} y={31} />
    <path d="M24 47q8-7 16 0" {...ln} strokeWidth={2.6} />
    <Clay d={dropD(18, 43, 0.75)} fill="water" shade="water-shade" sw={2} dx={-1} dy={-1.2} />
  </Svg>
);

const angry = () => (
  <Svg>
    <FaceBase />
    <Cheeks y={39} color="red" o={0.6} rx={5} gap={15} />
    <path d="M17 23l11 5M47 23l-11 5" {...ln} strokeWidth={3.2} />
    <Eye x={23} y={32} />
    <Eye x={41} y={32} />
    <path d="M24 47q8-5 16 0" {...ln} strokeWidth={2.6} />
    <path d="M44 13q4 0 4-4M52 9q0 4 4 4M56 17q-4 0-4 4M48 21q0-4-4-4" {...ln} stroke={ill("red-shade")} strokeWidth={2.6} />
  </Svg>
);

const zD = (x: number, y: number, s: number) => `M${x} ${y}h${s}l${-s} ${s}h${s}`;
const sleep = () => (
  <Svg>
    <FaceBase cx={29} cy={37} r={22} />
    <ellipse cx={16} cy={42} rx={3.6} ry={2.2} fill={ill("cheek")} opacity={0.75} />
    <ellipse cx={42} cy={42} rx={3.6} ry={2.2} fill={ill("cheek")} opacity={0.75} />
    <path d="M17 35q4.5 4 9 0M32 35q4.5 4 9 0" {...ln} strokeWidth={2.6} />
    <ellipse cx={29} cy={47} rx={2.6} ry={2.2} fill={LINE} />
    <Stroke d={zD(44, 15, 7)} color="sky" w={2.6} />
    <Stroke d={zD(53, 5, 5)} color="sky" w={2.2} />
  </Svg>
);

const sneeze = () => (
  <Svg>
    <FaceBase cx={28} cy={34} r={22} />
    <ellipse cx={14} cy={38} rx={3.6} ry={2.2} fill={ill("cheek")} opacity={0.75} />
    <path d="M16 27l5 3-5 3M33 27l-5 3 5 3" {...ln} strokeWidth={2.6} />
    <ellipse cx={24} cy={43} rx={3.6} ry={3} fill={LINE} />
    {[
      [52, 36, 2.4],
      [57, 44, 2],
      [52, 52, 2.2],
      [58, 28, 1.6],
    ].map(([x, y, r]) => (
      <Clay key={`${x}-${y}`} d={circleD(x, y, r)} fill="water" shade="water-shade" sw={1.6} dx={-0.6} dy={-0.6} />
    ))}
    <Clay d="M31 33C35 29 42 30 45 34C47 38 47 44 44 48C40 51 34 50 32 46C33 42 33 38 31 33Z" fill="cloud" shade="cloud-shade" />
    <path d="M38 36q2 3 1 7" fill="none" stroke={ill("cloud-shade")} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const sick = () => (
  <Svg>
    <FaceBase cx={30} cy={36} r={22} />
    <Cheeks y={41} color="red" o={0.5} gap={13} />
    <path d="M17 33q4.5-2.5 9 0M33 33q4.5-2.5 9 0" {...ln} />
    <path d="M17 33q4.5 3 9 0M33 33q4.5 3 9 0" {...ln} strokeWidth={2} />
    <path d="M26 47q3-2.5 6 0" {...ln} />
    <Stroke d="M31 46L52 40" color="cloud" w={3.4} />
    <Clay d={circleD(53, 39.5, 3.4)} fill="red" shade="red-shade" sw={2} dx={-1} dy={-1} />
    <Clay d="M13 18C14 11 21 7 30 7C39 7 46 11 47 18C42 21 36 22 30 22C24 22 18 21 13 18Z" fill="sky" shade="sky-shade" />
    <Hi cx={20} cy={12} rx={3} ry={1.6} />
    <path d="M24 11v6M36 11v6" stroke={ill("sky-shade")} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

/* ------------------------------ hình & dấu ------------------------------- */

const circle = () => (
  <Svg>
    <Clay d={circleD(32, 32, 26)} fill="red" shade="red-shade" dx={-3.5} dy={-4} />
    <Hi cx={22} cy={18} rx={6} ry={3.2} />
  </Svg>
);
const square = () => (
  <Svg>
    <Clay d="M8 8H56V56H8Z" fill="orange" shade="orange-shade" dx={-4} dy={-4.5} />
    <Hi cx={17} cy={16} rx={5} ry={2.6} />
  </Svg>
);
const TRI = (() => {
  const s = 52;
  const h = (s * Math.sqrt(3)) / 2;
  const top = 32 - h / 2 - 2;
  return `M32 ${f(top)}L${32 + s / 2} ${f(top + h)}H${32 - s / 2}Z`;
})();
const triangle = () => (
  <Svg>
    <Clay d={TRI} fill="sun" shade="sun-shade" dx={-3.5} dy={-4} />
    <Hi cx={25} cy={28} rx={4.4} ry={2.2} rot={-58} />
  </Svg>
);
const rectangle = () => (
  <Svg>
    <Clay d="M5 17H59V47H5Z" fill="leaf" shade="leaf-shade" dx={-4} dy={-4.5} />
    <Hi cx={14} cy={24} rx={5} ry={2.4} />
  </Svg>
);
const check = () => (
  <Svg>
    <Clay d={circleD(32, 32, 26)} fill="frog-shade" shade="leaf-shade" />
    <Hi cx={20} cy={18} rx={5} ry={2.6} o={0.5} />
    <Stroke d="M19 33l9 9 17-18" color="highlight" w={6} />
  </Svg>
);
const cross = () => (
  <Svg>
    <Clay d={circleD(32, 32, 26)} fill="red" shade="red-shade" />
    <Hi cx={20} cy={18} rx={5} ry={2.6} o={0.5} />
    <Stroke d="M22 22L42 42M42 22L22 42" color="highlight" w={6} />
  </Svg>
);

export const ART_PEOPLE: Record<string, () => ReactElement> = {
  baby,
  boy,
  girl,
  adult,
  grandma,
  grandpa,
  family,
  happy,
  sad,
  angry,
  sleep,
  sneeze,
  sick,
  circle,
  square,
  triangle,
  rectangle,
  check,
  cross,
};

