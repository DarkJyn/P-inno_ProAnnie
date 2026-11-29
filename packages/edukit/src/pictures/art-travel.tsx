import type { ReactElement } from "react";
import { Clay, HI, Hi, LINE, Stroke, Svg, circleD, ill, mirror } from "./kit";

/** Tranh SVG nhóm "travel" — cùng style với art.tsx (xem kit.tsx). Khoá trùng PICTURE_CATEGORIES. */

/* ------------------------------- xe cộ ------------------------------- */

/** Bánh xe: lốp sẫm + mâm xám. */
const Wheel = ({ cx, cy, r = 7 }: { cx: number; cy: number; r?: number }) => (
  <>
    <Clay d={circleD(cx, cy, r)} fill="dark" shade="dark-shade" sw={2.2} dx={-1.2} dy={-1.5} />
    <Clay d={circleD(cx, cy, r * 0.42)} fill="gray" shade="gray-shade" sw={1.6} dx={-0.6} dy={-0.6} />
  </>
);

/** Sóng nước dưới thuyền. */
const WAVES = "M4 58c5-3 9-3 14 0s9 3 14 0 9-3 14 0 9 3 14 0";

const car = () => (
  <Svg>
    <Clay d="M6 46V37c0-3 2-5 5-5h7l6-9c1.5-2 3-3 5.5-3h12c2.5 0 4 1 5.5 3l5 9h2c3 0 5 2 5 5v9c0 1-1 2-2 2H8c-1 0-2-1-2-2Z" fill="red" shade="red-shade" />
    <Clay d="M22 32l5-8.5h6.5V32Z" fill="sky" shade="sky-shade" sw={2} dx={-1} dy={-1} />
    <Clay d="M37.5 23.5h4.5c1 0 1.6.4 2 1l4.4 7.5H37.5Z" fill="sky" shade="sky-shade" sw={2} dx={-1} dy={-1} />
    <Hi cx={25} cy={27} rx={1.2} ry={2.6} rot={30} o={0.9} />
    <Hi cx={14} cy={35.5} rx={3.5} ry={1.6} rot={-10} />
    <Clay d={circleD(55, 38, 2.4)} fill="sun" shade="sun-shade" sw={1.6} dx={-0.6} dy={-0.6} />
    <path d="M36 37h4" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <Wheel cx={18} cy={48} />
    <Wheel cx={46} cy={48} />
  </Svg>
);

const bus = () => (
  <Svg>
    <Clay d="M5 16c0-3 2-5 5-5h40c4 0 8 4 8 8v26c0 2-1 3-3 3H8c-2 0-3-1-3-3Z" fill="sun" shade="sun-shade" />
    <path d="M5.5 37H57.5" stroke={ill("orange")} strokeWidth={3.5} />
    {[10, 21, 32].map((x) => (
      <Clay key={x} d={`M${x} 17h8v9h-8Z`} fill="sky" shade="sky-shade" sw={2} dx={-1} dy={-1} />
    ))}
    <Clay d="M45 17h5c2.5 0 4 2 4 4.5V30h-9Z" fill="sky" shade="sky-shade" sw={2} dx={-1} dy={-1} />
    <Hi cx={12.5} cy={20} rx={0.9} ry={2} rot={20} o={0.9} />
    <Hi cx={47.5} cy={21} rx={0.9} ry={2.4} rot={20} o={0.9} />
    <Clay d={circleD(55, 41, 2)} fill="cloud" shade="cloud-shade" sw={1.5} dx={-0.5} dy={-0.5} />
    <Wheel cx={16} cy={48} />
    <Wheel cx={45} cy={48} />
  </Svg>
);

const bike = () => (
  <Svg>
    {[15, 49].map((x) => (
      <g key={x}>
        <circle cx={x} cy={42} r={10.5} fill="none" stroke={LINE} strokeWidth={7.5} />
        <circle cx={x} cy={42} r={10.5} fill="none" stroke={ill("dark")} strokeWidth={4} />
        <Clay d={circleD(x, 42, 2.6)} fill="gray" shade="gray-shade" sw={1.6} dx={-0.6} dy={-0.6} />
      </g>
    ))}
    <Stroke d="M15 42L30 42L25 25M15 42L25 25M26 28H43M30 42L43 28M43 28L49 42" color="red" w={3.2} />
    <Stroke d="M43 28L41 19L47 17" color="dark" w={2.6} />
    <Clay d="M19 22.5c0-1.8 1.5-2.5 3.5-2.5H29c1.6 0 2.4 1 2 2.4c-.3 1-1.2 1.6-2.4 1.6H21c-1.3 0-2-.6-2-1.5Z" fill="dark" shade="dark-shade" sw={2} dx={-0.6} dy={-0.8} />
    <circle cx={30} cy={42} r={2.6} fill={ill("gray")} stroke={LINE} strokeWidth={1.8} />
  </Svg>
);

const motorbike = () => (
  <Svg>
    <Stroke d="M45 22L47 11M41 11H52" color="dark" w={2.6} />
    <Clay d="M7 44c0-9 6-15 15-15h6c3 0 4.5 2 4.5 5v6h8L43 20h6l-1 22c0 3-2 5-5 5H9.5c-1.5 0-2.5-1-2.5-3Z" fill="leaf" shade="leaf-shade" />
    <Clay d="M13 29c0-2.5 2.5-4 5.5-4H28c2 0 3.5 1 3.5 3v1.5H13Z" fill="dark" shade="dark-shade" sw={2.2} dx={-0.8} dy={-1} />
    <Clay d={circleD(50.5, 15.5, 3)} fill="sun" shade="sun-shade" sw={1.8} dx={-0.6} dy={-0.6} />
    <Hi cx={14} cy={36} rx={3.4} ry={1.6} rot={-35} />
    <Wheel cx={16} cy={48} r={6.5} />
    <Wheel cx={49} cy={48} r={6.5} />
  </Svg>
);

const train = () => (
  <Svg>
    <Clay d={circleD(47, 9, 4)} fill="cloud" shade="cloud-shade" sw={2} dx={-1} dy={-1} />
    <Clay d={circleD(55, 5.5, 3)} fill="cloud" shade="cloud-shade" sw={1.8} dx={-0.8} dy={-0.8} />
    <Clay d="M40 28l-1.5-13h10L47 28Z" fill="dark" shade="dark-shade" sw={2.2} />
    <Clay d="M24 27h27c3.5 0 6 2.5 6 6v12H24Z" fill="blue" shade="blue-shade" />
    <Clay d="M7 45V18h19v27Z" fill="red" shade="red-shade" />
    <Clay d="M5 18.5c0-2 1.5-3.5 3.5-3.5h16c2 0 3.5 1.5 3.5 3.5v1.5H5Z" fill="dark" shade="dark-shade" sw={2.2} dx={-0.8} dy={-1} />
    <Clay d="M11 24h11v9H11Z" fill="sky" shade="sky-shade" sw={2} dx={-1} dy={-1} />
    <Hi cx={13.5} cy={27} rx={0.9} ry={2} rot={20} o={0.9} />
    <Hi cx={31} cy={30.5} rx={4} ry={1.5} rot={-8} />
    <Clay d={circleD(54, 34, 2.2)} fill="sun" shade="sun-shade" sw={1.6} dx={-0.5} dy={-0.5} />
    <Clay d="M57 40l4 7.5h-4Z" fill="gray" shade="gray-shade" sw={1.8} dx={-0.5} dy={-0.6} />
    <Wheel cx={14} cy={49} r={6.5} />
    <Wheel cx={31} cy={50} r={5.5} />
    <Wheel cx={46} cy={50} r={5.5} />
    <path d="M14 49H46" stroke={LINE} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>
);

const plane = () => (
  <Svg>
    <Clay d="M9 33L5 15h6.5l12 17Z" fill="red" shade="red-shade" sw={2.2} />
    <Clay d="M6 36c0-4.5 3-8 8-8h30c8 0 14 4 15.5 8-1.5 4-7 6-13.5 6H12c-4 0-6-2.5-6-6Z" fill="cloud" shade="cloud-shade" />
    <path d="M48 30.5c3 .5 6 2 7.5 4.5H48Z" fill={ill("sky")} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
    {[19, 26, 33, 40].map((x) => (
      <circle key={x} cx={x} cy={34} r={2} fill={ill("sky")} stroke={LINE} strokeWidth={1.6} />
    ))}
    <Hi cx={16} cy={30.5} rx={3.4} ry={1.2} rot={-6} o={0.9} />
    <Clay d="M23 38.5h13L27 54h-6.5Z" fill="red" shade="red-shade" sw={2.2} />
  </Svg>
);

const boat = () => (
  <Svg>
    <Stroke d="M31 42V7" color="brown" w={2.6} />
    <Clay d="M34 9l19 29H34Z" fill="cloud" shade="cloud-shade" />
    <Clay d="M28 15v23H13Z" fill="sun" shade="sun-shade" sw={2.2} />
    <Clay d="M33 7.5l7 2.5-7 2.5Z" fill="red" shade="red-shade" sw={1.6} dx={-0.5} dy={-0.5} />
    <Hi cx={38} cy={22} rx={1.2} ry={4} rot={-30} o={0.9} />
    <Clay d="M5 41h54l-7.5 12a3 3 0 0 1-2.6 1.5H15.1a3 3 0 0 1-2.6-1.5Z" fill="red" shade="red-shade" />
    <path d="M10 46.5H54" stroke={HI} strokeWidth={2.2} strokeLinecap="round" opacity={0.85} />
    <path d={WAVES} fill="none" stroke={ill("water-shade")} strokeWidth={3} strokeLinecap="round" />
  </Svg>
);

const ship = () => (
  <Svg>
    <Clay d={circleD(44, 8, 3.6)} fill="cloud" shade="cloud-shade" sw={1.8} dx={-0.8} dy={-0.8} />
    <Clay d={circleD(51, 5.5, 2.6)} fill="cloud" shade="cloud-shade" sw={1.6} dx={-0.6} dy={-0.6} />
    <Clay d="M35 26l1-13h9l1 13Z" fill="red" shade="red-shade" sw={2.2} />
    <path d="M35.7 17.5h9.6" stroke={LINE} strokeWidth={3} />
    <Clay d="M12 27c0-1.5 1-2.5 2.5-2.5H48c1.5 0 2.5 1 2.5 2.5V38H12Z" fill="cloud" shade="cloud-shade" />
    {[17, 25, 33, 41].map((x) => (
      <Clay key={x} d={`M${x} 28.5h5v5h-5Z`} fill="sky" shade="sky-shade" sw={1.6} dx={-0.6} dy={-0.6} />
    ))}
    <Clay d="M3 37h58l-6 15a3 3 0 0 1-2.8 2H11.8a3 3 0 0 1-2.8-2Z" fill="blue" shade="blue-shade" />
    <path d="M6.5 46.5H57.5" stroke={ill("red")} strokeWidth={3.4} />
    {[16, 26, 36, 46].map((x) => (
      <circle key={x} cx={x} cy={41.5} r={1.8} fill={ill("cloud")} stroke={LINE} strokeWidth={1.4} />
    ))}
    <Hi cx={10} cy={40} rx={2.6} ry={1.1} rot={-10} />
    <path d={WAVES} fill="none" stroke={ill("water-shade")} strokeWidth={3} strokeLinecap="round" />
  </Svg>
);

const trafficLight = () => (
  <Svg>
    <Stroke d="M32 54V61" color="gray-shade" w={4} />
    <Clay d="M23 4h18c3.5 0 6 2.5 6 6v38c0 3.5-2.5 6-6 6H23c-3.5 0-6-2.5-6-6V10c0-3.5 2.5-6 6-6Z" fill="dark" shade="dark-shade" />
    {(
      [
        [15.5, "red", "red-shade"],
        [29, "sun", "sun-shade"],
        [42.5, "leaf", "leaf-shade"],
      ] as const
    ).map(([y, c, s]) => (
      <g key={y}>
        <Clay d={circleD(32, y, 6.3)} fill={c} shade={s} sw={2} dx={-1.2} dy={-1.4} />
        <circle cx={29.6} cy={y - 2.4} r={1.6} fill={HI} opacity={0.85} />
      </g>
    ))}
    <Hi cx={21} cy={11} rx={1} ry={3} rot={0} o={0.35} />
  </Svg>
);

const rocket = () => (
  <Svg>
    <Clay d="M25 44h14c0 7-3.5 12-7 17-3.5-5-7-10-7-17Z" fill="orange" shade="red" sw={2.2} />
    <path d="M28.5 45h7c0 4-1.8 7-3.5 10-1.7-3-3.5-6-3.5-10Z" fill={ill("sun")} />
    <Clay d="M21 30l-9 10v9l9-5Z" fill="red" shade="red-shade" sw={2.2} />
    <Clay d="M21 30l-9 10v9l9-5Z" fill="red" shade="red-shade" sw={2.2} transform={mirror} />
    <Clay d="M32 3c10 8 13 21 11.5 38h-23C19 24 22 11 32 3Z" fill="cloud" shade="cloud-shade" />
    <Clay d="M32 3c4.5 3.6 7.5 8.4 9.3 13.5H22.7C24.5 11.4 27.5 6.6 32 3Z" fill="red" shade="red-shade" sw={2.2} />
    <Clay d={circleD(32, 27, 5.5)} fill="sky" shade="sky-shade" sw={2.2} dx={-1} dy={-1.2} />
    <circle cx={30} cy={25} r={1.6} fill={HI} opacity={0.9} />
    <Clay d="M24 40.5h16v4.5H24Z" fill="dark" shade="dark-shade" sw={2} dx={-0.6} dy={-0.8} />
    <Hi cx={26} cy={26} rx={1.3} ry={5} rot={8} />
  </Svg>
);

/* ------------------------------- cơ thể ------------------------------- */

const eye = () => (
  <Svg>
    <path d="M16.4 26.1L12 19.5M23.9 24.2L21.5 16.5M32 23.5V15.5M40.1 24.2L42.5 16.5M47.6 26.1L52 19.5" stroke={LINE} strokeWidth={2.6} strokeLinecap="round" />
    <Clay d="M6 34C14 20 50 20 58 34C50 48 14 48 6 34Z" fill="cloud" shade="cloud-shade" />
    <Clay d={circleD(32, 34, 9.5)} fill="blue" shade="blue-shade" sw={2} dx={-1.5} dy={-1.5} />
    <circle cx={32} cy={34} r={4.6} fill={LINE} />
    <circle cx={35.2} cy={30.6} r={2.2} fill={HI} />
    <circle cx={29} cy={37.2} r={1} fill={HI} opacity={0.8} />
    <path d="M6 34C14 20 50 20 58 34" fill="none" stroke={LINE} strokeWidth={3.2} strokeLinecap="round" />
    <path d="M18 50q14 6 28 0" fill="none" stroke={ill("skin-shade")} strokeWidth={2.4} strokeLinecap="round" />
  </Svg>
);

const ear = () => (
  <Svg>
    <Clay d="M18 26C18 11 33 4 43 8.5C54 13.5 55 29 49 38C44 45 44 52 37 56.5C30 61 20 57 20 50.5C20 45 26 43 26 37.5C26 33 18 31.5 18 26Z" fill="skin" shade="skin-shade" />
    <path d="M27 25C27 16 37 12 43 17C48 22 46 30 41.5 34.5" fill="none" stroke={LINE} strokeWidth={2.2} strokeLinecap="round" />
    <path d="M33 29c4-1 7 2 6 6-1 3.5-4 5-4.5 9" fill="none" stroke={ill("skin-shade")} strokeWidth={3.2} strokeLinecap="round" />
    <Hi cx={24} cy={19} rx={1.8} ry={4.4} rot={30} />
  </Svg>
);

const nose = () => (
  <Svg>
    <Clay d="M32 6c4.5 0 5.5 6 6.5 12l3 17.5c7 2 11 6.5 11 11.5 0 6.5-6 8.5-11 6.5-2.5 2-6 3-9.5 3s-7-1-9.5-3c-5 2-11 0-11-6.5 0-5 4-9.5 11-11.5l3-17.5c1-6 2-12 6.5-12Z" fill="skin" shade="skin-shade" />
    <ellipse cx={25.5} cy={50} rx={3.6} ry={2.2} fill={LINE} opacity={0.8} transform="rotate(-15 25.5 50)" />
    <ellipse cx={38.5} cy={50} rx={3.6} ry={2.2} fill={LINE} opacity={0.8} transform="rotate(15 38.5 50)" />
    <Hi cx={30} cy={20} rx={1.4} ry={5} rot={5} />
    <Hi cx={20} cy={43} rx={2.4} ry={1.4} rot={-30} o={0.6} />
  </Svg>
);

const mouth = () => (
  <Svg>
    <Clay d="M5 27C13 20 24 25 32 22.5C40 25 51 20 59 27C55 44 45 53 32 53C19 53 9 44 5 27Z" fill="red" shade="red-shade" />
    <path d="M11.5 30H52.5C48.5 41 41 46.5 32 46.5S15.5 41 11.5 30Z" fill={ill("dark-shade")} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
    <path d="M22.5 43.5c4-3.5 15-3.5 19 0-2.5 2-5.5 3-9.5 3s-7-1-9.5-3Z" fill={ill("pink")} />
    <Clay d="M12 30.2H52c-.6 2.4-1.4 4.4-2.4 6H14.4c-1-1.6-1.8-3.6-2.4-6Z" fill="cloud" shade="cloud-shade" sw={1.8} dx={0} dy={-1} />
    <path d="M23 30.5v5.5M32 30.5v5.5M41 30.5v5.5" stroke={LINE} strokeWidth={1.6} strokeLinecap="round" />
    <Hi cx={16} cy={26} rx={3.4} ry={1.3} rot={-12} />
  </Svg>
);

const tongue = () => (
  <Svg>
    <Clay d="M7 22C15 16 25 20 32 18C39 20 49 16 57 22C53 35 44 40 32 40C20 40 11 35 7 22Z" fill="red" shade="red-shade" />
    <path d="M13.5 25H50.5C47 32 40.5 35 32 35S17 32 13.5 25Z" fill={ill("dark-shade")} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
    <Clay d="M14 25.2H50c-.5 1.8-1.2 3.2-2 4.4H16c-.8-1.2-1.5-2.6-2-4.4Z" fill="cloud" shade="cloud-shade" sw={1.6} dx={0} dy={-0.8} />
    <Clay d="M21.5 33c0-3 21-3 21 0V48c0 6.5-4.7 11-10.5 11S21.5 54.5 21.5 48Z" fill="pink" shade="pink-shade" />
    <path d="M32 36V48" stroke={ill("pink-shade")} strokeWidth={2.4} strokeLinecap="round" />
    <Hi cx={26} cy={40} rx={1.4} ry={4} rot={10} />
    <Hi cx={16} cy={21} rx={3} ry={1.2} rot={-12} />
  </Svg>
);

const hand = () => (
  <Svg>
    <g transform="translate(5 1)">
      <Clay d="M22 60C19 56 18 52 18 48L10.5 37A4 4 0 0 1 17 32.5L19 36V16A3.5 3.5 0 0 1 26 16V12A3.5 3.5 0 0 1 33 12V15A3.5 3.5 0 0 1 40 15V21A3 3 0 0 1 46 21V44C46 52 44 56 42 60Z" fill="skin" shade="skin-shade" />
      <path d="M26 16V29M33 15V28.5M40 21V29.5" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
      <path d="M24 46q6 4 12-1" fill="none" stroke={ill("skin-shade")} strokeWidth={2.4} strokeLinecap="round" />
      <Hi cx={22.5} cy={19} rx={1.1} ry={3.4} rot={0} />
      <Hi cx={25} cy={37} rx={2.4} ry={1.3} rot={-30} o={0.55} />
    </g>
  </Svg>
);

const foot = () => (
  <Svg>
    <Clay d="M32 20C42 19 48 26 46 36C44 44 44 52 40 57C36 61 28 61 25 56C22 50 24 44 21 37C18 29 22 21 32 20Z" fill="skin" shade="skin-shade" />
    {(
      [
        [41, 12, 5],
        [32, 10.5, 3.8],
        [24.5, 12, 3.3],
        [18.5, 16.2, 2.8],
        [14.8, 21.8, 2.4],
      ] as const
    ).map(([x, y, r]) => (
      <Clay key={x} d={circleD(x, y, r)} fill="skin" shade="skin-shade" sw={2} dx={-0.8} dy={-0.9} />
    ))}
    <path d="M27 44q3 4 2 9" fill="none" stroke={ill("skin-shade")} strokeWidth={2.6} strokeLinecap="round" />
    <Hi cx={29} cy={27} rx={2.6} ry={4.4} rot={20} />
  </Svg>
);

const leg = () => (
  <Svg>
    <g transform="translate(-5 0)">
      <Clay d="M18 4H33C35 12 40 20 42 27C43 32 41 36 39 40L37 50C42 50 50 51 54 54C57 56 56 60 52 60H26C23 60 23 56 25 52C22 46 21 39 24 33C25.5 30 24 27 22 23C19 17 18 10 18 4Z" fill="skin" shade="skin-shade" />
      <Clay d="M16 3h19c.8 3 1.5 6 2.5 9C31 15 23 15 17.5 13 17 10 16.5 7 16 3Z" fill="blue" shade="blue-shade" sw={2.2} />
      <path d="M38 25q3 4 1 8" fill="none" stroke={ill("skin-shade")} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M50 55v4M46 54v5" stroke={ill("skin-shade")} strokeWidth={2} strokeLinecap="round" />
      <Hi cx={25} cy={20} rx={1.6} ry={4.5} rot={-20} />
    </g>
  </Svg>
);

const arm = () => (
  <Svg>
    <Clay d="M6 52H40C50 52 55 46 53 38L50 22H41L42 34C42 37 40 39 37 38C35 30 27 25 19 29C14 31.5 10 35 6 35Z" fill="skin" shade="skin-shade" />
    <Clay d="M37 11c0-3.5 2.5-6 6-6h5c4 0 7 3 7 7v6c0 4-3 7-7 7h-5c-3.5 0-6-2.5-6-6Z" fill="skin" shade="skin-shade" />
    <path d="M37.5 13H43M37.5 18.5H43M43 9.5q4.5 1 4.5 6" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <Clay d="M3 33c3 0 5 1.5 6 2v17.5c-1 .5-3 1.5-6 1.5Z" fill="sky" shade="sky-shade" sw={2.2} dx={-1} dy={-1} />
    <Hi cx={22} cy={33} rx={4} ry={1.8} rot={-25} />
    <path d="M40 44q-4 3-10 3" fill="none" stroke={ill("skin-shade")} strokeWidth={2.4} strokeLinecap="round" />
  </Svg>
);

const brain = () => (
  <Svg>
    <Clay d="M35 44l1.5 13h7L41 44Z" fill="pink-shade" shade="violet-shade" sw={2.2} />
    <Clay d="M14 40C6 38 5 27 12 23C11 15 20 9 28 12.5C32 6.5 43 7 46 13.5C54 12.5 60 20.5 56.5 28C61 33 58 43 50 43C48 49 40 50 36 46C32 50 24 50 22 45C18 46 15 44 14 40Z" fill="pink" shade="pink-shade" />
    <path d="M20 21c4 0 6 3 5 6.5M33 13c-2 3.5 0 7 4 7.5M45 18c-3 2-3 5.5 0 7.5M11.5 31c3.5 0 6 1.5 6.5 4M52 31c-3.5.5-5 3-4.5 5.5M28 44c1.5-2 4.5-2 6 0" fill="none" stroke={ill("pink-shade")} strokeWidth={2.4} strokeLinecap="round" />
    <Hi cx={17} cy={22} rx={3.4} ry={1.8} rot={-35} />
    <ellipse cx={22.5} cy={36} rx={2.8} ry={1.8} fill={ill("cheek")} opacity={0.75} />
    <ellipse cx={41.5} cy={36} rx={2.8} ry={1.8} fill={ill("cheek")} opacity={0.75} />
    {[27, 37].map((x) => (
      <g key={x}>
        <circle cx={x} cy={31} r={2.2} fill={LINE} />
        <circle cx={x + 0.8} cy={30.2} r={0.8} fill={HI} />
      </g>
    ))}
    <path d="M29 36q3 2.7 6 0" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const BONE_D =
  "M20.54 28.5H43.46A7 7 0 1 1 53.6 32A7 7 0 1 1 43.46 35.5H20.54A7 7 0 1 1 10.4 32A7 7 0 1 1 20.54 28.5Z";
const bone = () => (
  <Svg>
    <g transform="rotate(-35 32 32) translate(0 0)">
      <Clay d={BONE_D} fill="cream" shade="cream-shade" transform="scale(1.04) translate(-1.3 -1.3)" />
      <Hi cx={13} cy={22.5} rx={2.2} ry={1.3} rot={-30} o={0.9} />
      <path d="M24 30.5H38" stroke={HI} strokeWidth={1.8} strokeLinecap="round" opacity={0.9} />
    </g>
  </Svg>
);

export const ART_TRAVEL: Record<string, () => ReactElement> = {
  car,
  bus,
  bike,
  motorbike,
  train,
  plane,
  boat,
  ship,
  "traffic-light": trafficLight,
  rocket,
  eye,
  ear,
  nose,
  mouth,
  tongue,
  hand,
  foot,
  leg,
  arm,
  brain,
  bone,
};
