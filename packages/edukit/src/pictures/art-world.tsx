import type { ReactElement } from "react";
import { CLOUD_D, Clay, Face, HI, Hi, LINE, Stroke, Svg, circleD, dropD, ellipseD, f, ill, starD } from "./kit";

/** Tranh SVG nhóm "world" — cùng style với art.tsx (xem kit.tsx). Khoá trùng PICTURE_CATEGORIES. */

const BOLT_D = "M37 4L15 36H29L23 60L49 26H35L43 4Z";

/* ------------------------------- thời tiết ------------------------------- */

const thunder = () => (
  <Svg>
    {[
      [13, 54],
      [51, 54],
    ].map(([x, y]) => (
      <Clay key={x} d={dropD(x, y, 0.75)} fill="water" shade="water-shade" sw={2} dx={-1.2} dy={-1.5} />
    ))}
    <Clay d="M35 34L25 47H32L27 60L43 42H35L40 34Z" fill="sun" shade="sun-shade" sw={2.2} dx={-1.5} dy={-1.5} />
    <Clay d={CLOUD_D} fill="rain-cloud" shade="rain-cloud-shade" transform="translate(0 -12)" />
    <Hi cx={27} cy={15} rx={5} ry={2.2} />
    <Face x={32} y={24} gap={5} r={2.1} smile={0} />
    <path d="M24.5 19.5l4 1.5M39.5 19.5l-4 1.5" stroke={LINE} strokeWidth={1.8} strokeLinecap="round" />
    <path d="M29 30.5q3-2 6 0" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const lightning = () => (
  <Svg>
    <Clay d={BOLT_D} fill="sun" shade="sun-shade" />
    <Hi cx={30} cy={16} rx={1.8} ry={5} rot={35} />
  </Svg>
);

const wind = () => (
  <Svg>
    <Stroke d="M26 22H43a6.5 6.5 0 1 0-6.5-6.5" color="sky" w={4} />
    <Stroke d="M28 33H51a6 6 0 1 1-6 6" color="sky" w={4} />
    <Stroke d="M24 44H38a5 5 0 1 1-5 5" color="sky" w={4} />
    <Clay d={circleD(14, 33, 10)} fill="cloud" shade="cloud-shade" />
    <Hi cx={10} cy={27} rx={3} ry={1.6} o={1} />
    <Face x={12} y={31} gap={3.4} r={1.6} smile={0} cheeks={false} />
    <ellipse cx={8} cy={37} rx={2.2} ry={1.5} fill={ill("cheek")} opacity={0.8} />
    <circle cx={18.5} cy={36} r={2.3} fill={LINE} />
  </Svg>
);

const earth = () => (
  <Svg>
    <Clay d={circleD(32, 32, 27)} fill="water" shade="water-shade" />
    <Clay d="M12 22C16 14 26 11 31 14C34 17 30 22 26 23C22 25 24 31 20 34C16 37 11 32 11 27Z" fill="leaf" shade="leaf-shade" sw={2} dx={-1.2} dy={-1.5} />
    <Clay d="M38 24C44 21 52 26 53 34C54 42 48 48 44 52C40 54 38 48 39 43C40 38 34 36 34 31C34 27 35 25 38 24Z" fill="leaf" shade="leaf-shade" sw={2} dx={-1.2} dy={-1.5} />
    <Clay d="M18 45C21 43 26 45 26 49C25 52 21 53 18 51C16 49 16 46 18 45Z" fill="leaf" shade="leaf-shade" sw={2} dx={-1} dy={-1.2} />
    <Hi cx={20} cy={15} rx={4} ry={2} o={0.8} />
  </Svg>
);

const fire = () => (
  <Svg>
    <Clay d="M32 4C36 14 49 20 51 35C53 49 43 59 32 59C21 59 11 49 13 35C14 27 19 22 22 15C24 21 26 24 28 24C28 16 29 10 32 4Z" fill="orange" shade="red" />
    <Clay d="M32 28C35 34 42 37 42 45C42 51 37 55 32 55C27 55 22 51 22 45C22 39 26 37 28 33C30 35 31 32 32 28Z" fill="sun" shade="sun-shade" sw={2.2} dx={-1.5} dy={-2} />
    <Hi cx={20} cy={33} rx={2} ry={4.5} rot={20} />
  </Svg>
);

const ice = () => (
  <Svg>
    <Clay d="M8 22L32 32V58L8 47Z" fill="sky" shade="sky-shade" dx={-1.5} dy={-2} />
    <Clay d="M56 22L32 32V58L56 47Z" fill="sky-shade" shade="water-shade" dx={-1.5} dy={-2} />
    <Clay d="M32 10L56 22L32 32L8 22Z" fill="cloud" shade="cloud-shade" dx={-1} dy={-1.5} />
    <path d="M13 30V40M17 33V37" stroke={HI} strokeWidth={2.6} strokeLinecap="round" opacity={0.9} />
    <Hi cx={26} cy={18} rx={4} ry={1.6} rot={-25} o={1} />
    <path d="M44 34l3-1.4" stroke={HI} strokeWidth={2.2} strokeLinecap="round" opacity={0.7} />
  </Svg>
);

const mountain = () => (
  <Svg>
    <Clay d="M30 56L45 24L60 56Z" fill="stone-shade" shade="dark" />
    <Clay d="M4 56L24 12L46 56Z" fill="stone" shade="stone-shade" />
    <Clay d="M16 29.6L24 12L32 29.6L28 27L24 31L20 27Z" fill="cloud" shade="cloud-shade" sw={2.2} dx={-0.8} dy={-1} />
    <Clay d="M40.2 36.3L45 24L50.4 36.3L47 34.5L45 37L43 34.5Z" fill="cloud" shade="cloud-shade" sw={2} dx={-0.6} dy={-0.8} />
    <Clay d="M2 56Q32 50 62 56V58a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z" fill="leaf" shade="leaf-shade" sw={2.2} dx={0} dy={-1.5} />
  </Svg>
);

const sunrise = () => (
  <Svg>
    {Array.from({ length: 5 }, (_, i) => {
      const a = Math.PI + (Math.PI / 6) * (i + 1);
      return <Stroke key={i} d={`M${f(32 + 21 * Math.cos(a))} ${f(40 + 21 * Math.sin(a))}L${f(32 + 27 * Math.cos(a))} ${f(40 + 27 * Math.sin(a))}`} color="sun-shade" w={4} />;
    })}
    <Clay d="M16 40A16 16 0 0 1 48 40Z" fill="sun" shade="sun-shade" />
    <Hi cx={24} cy={31} rx={3.6} ry={2} />
    <Face x={32} y={33} gap={5} r={2.1} smile={0} />
    <Clay d="M4 40H60V54a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z" fill="leaf" shade="leaf-shade" dx={0} dy={-2.5} />
    <path d="M14 48q5-2 10 0M38 52q5-2 10 0" fill="none" stroke={ill("leaf-shade")} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>
);

const night = () => (
  <Svg>
    <Clay d="M11 5H53a6 6 0 0 1 6 6V53a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6V11a6 6 0 0 1 6-6Z" fill="night" shade="dark-shade" dx={-2} dy={-2.5} />
    <Clay d="M38 12A15 15 0 1 0 52 34A12 12 0 0 1 38 12Z" fill="sun" shade="sun-shade" sw={2.2} dx={-1.5} dy={-2} />
    <Hi cx={27} cy={23} rx={1.6} ry={3.6} rot={25} />
    <Clay d={starD(16, 46, 6, 2.8)} fill="sun" shade="sun-shade" sw={1.8} dx={-0.6} dy={-0.8} />
    <Clay d={starD(46, 46, 4.5, 2.1)} fill="sun" shade="sun-shade" sw={1.6} dx={-0.5} dy={-0.6} />
    <Clay d={starD(14, 18, 3.8, 1.8)} fill="sun" shade="sun-shade" sw={1.5} dx={-0.4} dy={-0.5} />
    <circle cx={50} cy={13} r={1.4} fill={HI} />
    <circle cx={30} cy={51} r={1.3} fill={HI} />
  </Svg>
);

const hotDay = () => (
  <Svg>
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return <Stroke key={i} d={`M${f(29 + 20 * Math.cos(a))} ${f(30 + 20 * Math.sin(a))}L${f(29 + 25.5 * Math.cos(a))} ${f(30 + 25.5 * Math.sin(a))}`} color="red" w={4} />;
    })}
    <Clay d={circleD(29, 30, 15)} fill="orange" shade="orange-shade" />
    <Hi cx={22.5} cy={22} rx={4} ry={2.3} />
    <Face x={29} y={28} gap={5} r={2.1} smile={0} />
    <ellipse cx={21.5} cy={33} rx={3} ry={2} fill={ill("red")} opacity={0.75} />
    <ellipse cx={36.5} cy={33} rx={3} ry={2} fill={ill("red")} opacity={0.75} />
    <path d="M25.5 34h7a3.5 3.5 0 0 1-7 0Z" fill={ill("red-shade")} stroke={LINE} strokeWidth={1.8} strokeLinejoin="round" />
    <Clay d={dropD(53, 48, 0.85)} fill="water" shade="water-shade" sw={2} dx={-1.2} dy={-1.5} />
    <Clay d={dropD(46, 58, 0.6)} fill="water" shade="water-shade" sw={1.8} dx={-1} dy={-1.2} />
  </Svg>
);

const flake = (x: number, y: number, s: number) => (
  <g key={`${x}-${y}`}>
    {[0, 60, 120].map((deg) => (
      <path key={deg} d={`M${x} ${y - s}V${y + s}`} transform={`rotate(${deg} ${x} ${y})`} stroke={ill("sky-shade")} strokeWidth={2.2} strokeLinecap="round" />
    ))}
  </g>
);

const coldDay = () => (
  <Svg>
    {flake(8, 14, 4)}
    {flake(57, 22, 4)}
    {flake(55, 8, 2.6)}
    <Clay d={circleD(32, 33, 16)} fill="skin" shade="skin-shade" />
    <Clay d="M15 29C15 15 22 9 32 9C42 9 49 15 49 29Z" fill="blue" shade="blue-shade" />
    <Clay d="M14 27H50a2.5 2.5 0 0 1 0 5H14a2.5 2.5 0 0 1 0-5Z" fill="sky" shade="sky-shade" sw={2.2} dx={-1} dy={-1.2} />
    <Clay d={circleD(32, 8, 4.5)} fill="cloud" shade="cloud-shade" sw={2.2} dx={-1} dy={-1.2} />
    <Hi cx={22} cy={17} rx={3.6} ry={1.8} />
    <Clay d="M40 50L46 62H38L35 52Z" fill="red" shade="red-shade" sw={2.2} dx={-1} dy={-1.2} />
    <Clay d="M14 47a4 4 0 0 1 4-4H46a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4Z" fill="red" shade="red-shade" />
    <path d="M20 48H44" stroke={ill("red-shade")} strokeWidth={2} strokeLinecap="round" strokeDasharray="0.1 4" />
    <Face x={32} y={35} gap={5} r={2} smile={0} cheeks={false} />
    <ellipse cx={23} cy={39} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.8} />
    <ellipse cx={41} cy={39} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.8} />
    <path d="M28 40.5l2-1.5 2 1.5 2-1.5 2 1.5" fill="none" stroke={LINE} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

/* -------------------------------- đồ vật -------------------------------- */

const magnet = () => (
  <Svg>
    <Clay d="M8 12H24V34a8 8 0 0 0 16 0V12H56V34a24 24 0 0 1-48 0Z" fill="red" shade="red-shade" />
    <Clay d="M8 12H24V22H8Z" fill="gray" shade="gray-shade" sw={2.2} dx={-1.5} dy={-1.5} />
    <Clay d="M40 12H56V22H40Z" fill="gray" shade="gray-shade" sw={2.2} dx={-1.5} dy={-1.5} />
    <Hi cx={14} cy={36} rx={1.8} ry={5} rot={0} />
    <path d="M13 3l3 4M20 3l-1 4M44 3l1 4M51 3l-3 4" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const thermometer = () => (
  <Svg>
    <Clay d="M25 12a7 7 0 0 1 14 0V39.5a11 11 0 1 1-14 0Z" fill="cloud" shade="cloud-shade" />
    <path d="M32 22V44" stroke={LINE} strokeWidth={7.5} strokeLinecap="round" />
    <path d="M32 22V44" stroke={ill("red")} strokeWidth={4} strokeLinecap="round" />
    <Clay d={circleD(32, 48, 7)} fill="red" shade="red-shade" sw={2} dx={-1.2} dy={-1.5} />
    <path d="M40 16h5M40 23h3.5M40 30h5M40 37h3.5" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <Hi cx={28.5} cy={15} rx={1.3} ry={3.6} rot={0} o={0.9} />
    <circle cx={29.5} cy={45.5} r={1.5} fill={HI} opacity={0.8} />
  </Svg>
);

const school = () => (
  <Svg>
    <Stroke d="M32 18V3" color="gray-shade" w={2} />
    <Clay d="M33 3H48L45 7.5L48 12H33Z" fill="red" shade="red-shade" sw={2} dx={-1} dy={-1} />
    <path d={starD(39.5, 7.6, 2.8, 1.2)} fill={ill("sun")} />
    <Clay d="M8 30H56V58H8Z" fill="sun" shade="sun-shade" />
    <Clay d="M4 31L14 19H50L60 31Z" fill="red" shade="red-shade" />
    <Clay d="M26 44a6 6 0 0 1 12 0V58H26Z" fill="brown" shade="brown-shade" sw={2.2} />
    {[12, 44].map((x) => (
      <g key={x}>
        <Clay d={`M${x} 36H${x + 8}V44H${x}Z`} fill="sky" shade="sky-shade" sw={2} dx={-1} dy={-1} />
        <Clay d={`M${x} 48H${x + 8}V54H${x}Z`} fill="sky" shade="sky-shade" sw={2} dx={-1} dy={-1} />
      </g>
    ))}
    <Hi cx={20} cy={24} rx={3.6} ry={1.4} rot={-10} />
    <circle cx={35} cy={51} r={1.2} fill={LINE} />
  </Svg>
);

const lantern = () => (
  <Svg>
    <path d="M32 2V9" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <Stroke d="M32 50V54M28 54L26 61M32 54V62M36 54L38 61" color="red" w={2.5} />
    <Clay d={ellipseD(32, 30, 21, 17)} fill="red" shade="red-shade" />
    <path d="M32 13V47M22 15C16 24 16 36 22 45M42 15C48 24 48 36 42 45" fill="none" stroke={ill("red-shade")} strokeWidth={2.2} strokeLinecap="round" />
    <Clay d="M23 9H41a2 2 0 0 1 2 2v3H21v-3a2 2 0 0 1 2-2Z" fill="sun" shade="sun-shade" sw={2.2} dx={-1} dy={-1} />
    <Clay d="M21 46H43v3a2 2 0 0 1-2 2H23a2 2 0 0 1-2-2Z" fill="sun" shade="sun-shade" sw={2.2} dx={-1} dy={-1} />
    <Hi cx={18} cy={24} rx={2.2} ry={5} rot={20} />
  </Svg>
);

const toothbrush = () => (
  <Svg>
    <g transform="rotate(-35 32 32)">
      <Clay d="M4 40a3.5 3.5 0 0 1 3.5-3.5H44V44H7.5A3.5 3.5 0 0 1 4 40Z" fill="blue" shade="blue-shade" />
      <Clay d="M42 36H58a3.5 3.5 0 0 1 3.5 3.5v1a3.5 3.5 0 0 1-3.5 3.5H42Z" fill="blue" shade="blue-shade" />
      <Clay d="M43 27H59V36H43Z" fill="cloud" shade="cloud-shade" sw={2.2} dx={-1} dy={-1.2} />
      <path d="M47 28.5V35M51 28.5V35M55 28.5V35" stroke={ill("cloud-shade")} strokeWidth={1.8} strokeLinecap="round" />
      <Clay d="M42 27c0-4 3-6 6-5 1-3 6-3 7 0 3-1 5 2 4 5Z" fill="cloud" shade="sky" sw={2} dx={-0.8} dy={-1} />
      <Hi cx={14} cy={38.5} rx={4} ry={1.1} rot={0} />
    </g>
  </Svg>
);

const soap = () => (
  <Svg>
    <Clay d="M8 38a9 9 0 0 1 9-9H47a9 9 0 0 1 9 9V47a9 9 0 0 1-9 9H17a9 9 0 0 1-9-9Z" fill="pink" shade="pink-shade" />
    <Hi cx={18} cy={34} rx={4.5} ry={1.8} rot={-10} />
    <Clay d="M16 31c-2-5 4-8 7-5 2-4 8-4 10 0 3-3 9-1 8 4Z" fill="cloud" shade="cloud-shade" sw={2.2} dx={-1} dy={-1.2} />
    {[
      [22, 18, 7],
      [38, 13, 5],
      [50, 22, 4],
      [12, 8, 3],
    ].map(([x, y, r]) => (
      <g key={x}>
        <circle cx={x} cy={y} r={r} fill={ill("sky")} fillOpacity={0.35} stroke={LINE} strokeWidth={2} />
        <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.28} fill={HI} />
      </g>
    ))}
  </Svg>
);

const bed = () => (
  <Svg>
    <Clay d="M12 46H52V54H12Z" fill="brown-shade" shade="dark" sw={2.2} dx={0} dy={-1.5} />
    <Clay d="M12 38H52V47H12Z" fill="cream" shade="cream-shade" sw={2.2} dx={0} dy={-1.5} />
    <Clay d={ellipseD(21, 34, 7.5, 4.5)} fill="cloud" shade="cloud-shade" sw={2.2} dx={-1} dy={-1.2} />
    <Clay d="M27 37C33 32 46 32 52 35V49H27Z" fill="blue" shade="blue-shade" />
    <path d="M33 39v8M40 38v9M47 38v9" stroke={ill("blue-shade")} strokeWidth={2} strokeLinecap="round" opacity={0.6} />
    <Clay d="M5 22a5 5 0 0 1 10 0V59H5Z" fill="brown" shade="brown-shade" />
    <Clay d="M49 34a5 5 0 0 1 10 0V59H49Z" fill="brown" shade="brown-shade" />
    <Hi cx={8.5} cy={24} rx={1.2} ry={3.2} rot={0} />
    <Hi cx={31} cy={36} rx={2.6} ry={1.1} rot={-15} />
  </Svg>
);

const backpack = () => (
  <Svg>
    <Stroke d="M26 12V9a6 6 0 0 1 12 0v3" color="blue-shade" w={3} />
    <Clay d="M12 24a12 12 0 0 1 12-12H40a12 12 0 0 1 12 12V54a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5Z" fill="blue" shade="blue-shade" />
    <Clay d="M12 25a12 12 0 0 1 12-12H40a12 12 0 0 1 12 12v5H12Z" fill="sky" shade="sky-shade" sw={2.2} dx={-1} dy={-1.5} />
    <Clay d="M19 39H45V51a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4Z" fill="sky" shade="sky-shade" sw={2.2} dx={-1} dy={-1.5} />
    <Clay d="M28 27H36V35H28Z" fill="sun" shade="sun-shade" sw={2} dx={-1} dy={-1} />
    <path d="M24 46H40" stroke={ill("sky-shade")} strokeWidth={2} strokeLinecap="round" />
    <Hi cx={20} cy={20} rx={3.4} ry={1.6} rot={-30} />
  </Svg>
);

export const ART_WORLD: Record<string, () => ReactElement> = {
  thunder,
  lightning,
  wind,
  earth,
  fire,
  ice,
  mountain,
  sunrise,
  night,
  "hot-day": hotDay,
  "cold-day": coldDay,
  magnet,
  thermometer,
  school,
  lantern,
  toothbrush,
  soap,
  bed,
  backpack,
};
