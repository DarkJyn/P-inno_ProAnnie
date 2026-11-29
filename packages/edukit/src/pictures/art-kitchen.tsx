import type { ReactElement } from "react";
import { Clay, HI, Hi, LINE, Stroke, Svg, circleD, ill, starD } from "./kit";

/** Tranh SVG nhóm "kitchen" — cùng style với art.tsx (xem kit.tsx). Khoá trùng PICTURE_CATEGORIES. */

/* -------------------------------- trái cây -------------------------------- */

const banana = () => (
  <Svg>
    <Clay d="M46 12C58 34 46 58 13 54C7 53 7 47 11 46C28 42 38 32 37 14Z" fill="sun" shade="sun-shade" />
    <path d="M44 22C46 35 38 44 22 49" fill="none" stroke={ill("sun-shade")} strokeWidth={2.2} strokeLinecap="round" />
    <Clay d="M37 14L38 6C40 4 44 4 46 6L46 12Z" fill="brown" shade="brown-shade" sw={2.2} dx={-1} dy={-1} />
    <circle cx={10} cy={50} r={1.8} fill={ill("brown-shade")} />
    <Hi cx={33} cy={36} rx={1.6} ry={5} rot={55} />
  </Svg>
);

const mango = () => (
  <Svg>
    <Clay d="M20 13C34 6 54 18 56 36C57 50 46 59 34 55C22 51 18 44 12 37C7 29 9 17 20 13Z" fill="sun" shade="orange" />
    <Stroke d="M22 12C22 9 23 6 25 4" color="brown" w={3} />
    <Clay d="M24 9C30 2 40 3 43 6C38 12 30 13 24 9Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <ellipse cx={26} cy={20} rx={7} ry={4} transform="rotate(25 26 20)" fill={ill("orange")} opacity={0.55} />
    <Hi cx={16} cy={27} rx={2.6} ry={5.5} rot={25} />
  </Svg>
);

const watermelon = () => (
  <Svg>
    <Clay d="M5 21H59A27 27 0 0 1 5 21Z" fill="leaf" shade="leaf-shade" />
    <path d="M9.5 21H54.5A22.5 22.5 0 0 1 9.5 21Z" fill={ill("cream")} />
    <Clay d="M12 21H52A20 20 0 0 1 12 21Z" fill="red" shade="red-shade" sw={2} dx={-1.5} dy={-2} />
    {[
      [22, 27, -20],
      [32, 31, 0],
      [42, 27, 20],
      [27, 37, -10],
      [37, 37, 10],
    ].map(([x, y, r]) => (
      <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={1.4} ry={2.3} transform={`rotate(${r} ${x} ${y})`} fill={LINE} />
    ))}
    <Hi cx={18} cy={24} rx={1.4} ry={4} rot={-60} o={0.6} />
  </Svg>
);

const GRAPES: [number, number][] = [
  [32, 49],
  [25, 38],
  [39, 38],
  [18, 27],
  [32, 27],
  [46, 27],
];
const grapes = () => (
  <Svg>
    <Stroke d="M32 21V12C32 9 34 7 36 6" color="brown" w={3} />
    <Clay d="M33 14C29 6 18 5 14 8C18 15 27 17 33 14Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    {GRAPES.map(([x, y]) => (
      <g key={`${x}-${y}`}>
        <Clay d={circleD(x, y, 7.5)} fill="violet" shade="violet-shade" sw={2.2} dx={-1.5} dy={-2} />
        <Hi cx={x - 3} cy={y - 3} rx={1.2} ry={2.2} rot={35} o={0.75} />
      </g>
    ))}
  </Svg>
);

const strawberry = () => (
  <Svg>
    <Clay d="M32 58C20 54 8 41 9 29C10 19 20 17 32 20C44 17 54 19 55 29C56 41 44 54 32 58Z" fill="red" shade="red-shade" />
    {[
      [22, 30],
      [32, 29],
      [42, 30],
      [18, 39],
      [27, 39],
      [37, 39],
      [46, 39],
      [24, 47],
      [33, 48],
      [41, 46],
    ].map(([x, y]) => (
      <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={1.1} ry={1.7} fill={ill("sun")} />
    ))}
    <Clay d="M32 23L20 23L25 17L17 13L27 13L32 7L37 13L47 13L39 17L44 23Z" fill="leaf" shade="leaf-shade" sw={2.2} dx={-1} dy={-1.5} />
    <Stroke d="M32 10V5" color="leaf-shade" w={2.5} />
    <Hi cx={16} cy={32} rx={2} ry={4.5} rot={25} />
  </Svg>
);

/* -------------------------------- rau củ, món ăn -------------------------------- */

const carrot = () => (
  <Svg>
    <Clay d="M44 18C40 14 30 12 28 6C26 12 34 18 40 22Z" fill="leaf" shade="leaf-shade" sw={2.2} dx={-1} dy={-1} />
    <Clay d="M46 20C46 14 54 6 60 8C56 12 52 18 48 22Z" fill="leaf" shade="leaf-shade" sw={2.2} dx={-1} dy={-1} />
    <Clay d="M44 18C44 10 48 4 52 4C52 10 50 16 47 21Z" fill="frog" shade="frog-shade" sw={2.2} dx={-1} dy={-1} />
    <Clay d="M8 58C11 50 26 28 33 20C40 13 52 24 45 31C37 39 16 55 8 58Z" fill="orange" shade="orange-shade" />
    <path d="M29 29l5 4.5M22 38l4.5 4M16 47l3.5 3" stroke={ill("orange-shade")} strokeWidth={2.2} strokeLinecap="round" />
    <Hi cx={29} cy={26} rx={1.6} ry={5} rot={40} />
  </Svg>
);

const corn = () => (
  <Svg>
    <Clay d="M32 5C41 5 45 16 45 30C45 44 39 52 32 52C25 52 19 44 19 30C19 16 23 5 32 5Z" fill="sun" shade="sun-shade" />
    <path d="M27 9V48M32 6V51M37 9V48M21 16H43M19.5 23H44.5M19 30H45M19.5 37H44.5M21 44H43" stroke={ill("sun-shade")} strokeWidth={1.8} strokeLinecap="round" />
    <Hi cx={25} cy={15} rx={1.6} ry={4} rot={10} o={0.85} />
    <Clay d="M32 60C18 58 9 44 12 26C18 34 26 42 34 50Z" fill="leaf" shade="leaf-shade" />
    <Clay d="M30 60C44 58 55 44 52 26C46 34 38 42 30 50Z" fill="frog" shade="frog-shade" />
  </Svg>
);

const riceBowl = () => (
  <Svg>
    <Clay d="M9 34C8 25 15 20 21 22C23 15 34 13 38 18C44 15 55 20 55 34Z" fill="cloud" shade="cloud-shade" />
    <path d="M18 27q2 -1 3 1M28 21q2 -1 3 1M40 23q2 -1 3 1M33 29q2 -1 3 1M46 29q2 -1 3 1M24 32q2 -1 3 1" fill="none" stroke={ill("cloud-shade")} strokeWidth={1.6} strokeLinecap="round" />
    <Stroke d="M34 26L58 6M39 28L60 13" color="brown" w={2.6} />
    <Clay d="M24 52H40L38 59H26Z" fill="blue" shade="blue-shade" sw={2.2} dx={-1} dy={-1} />
    <Clay d="M5 33H59C59 46 48 55 32 55C16 55 5 46 5 33Z" fill="sky" shade="sky-shade" />
    <path d="M7.5 40H56.5" stroke={ill("blue")} strokeWidth={3} />
    <Hi cx={14} cy={39} rx={1.4} ry={3.5} rot={-30} o={0.8} />
  </Svg>
);

const bread = () => (
  <Svg>
    <Clay d="M9 52C3 46 10 35 22 26C34 17 50 8 56 13C62 19 54 32 42 41C30 50 15 58 9 52Z" fill="fur" shade="fur-shade" />
    {[
      "M19 41q5 -6 11 -6",
      "M28 34q5 -6 11 -6",
      "M37 27q5 -6 11 -6",
    ].map((d) => (
      <path key={d} d={d} fill="none" stroke={ill("cream")} strokeWidth={3.4} strokeLinecap="round" />
    ))}
    <Hi cx={16} cy={41} rx={1.6} ry={4.5} rot={50} o={0.6} />
  </Svg>
);

const milk = () => (
  <Svg>
    <Clay d="M22 6H42V15H22Z" fill="cloud" shade="cloud-shade" sw={2.2} dx={-1} dy={-1} />
    <Clay d="M15 27L22 15H42L49 27Z" fill="blue" shade="blue-shade" />
    <Clay d="M15 27H49V56a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3Z" fill="cloud" shade="cloud-shade" />
    <path d="M16.3 35H47.7V49H16.3Z" fill={ill("sky")} />
    <path d="M16.3 35H47.7M16.3 49H47.7" stroke={LINE} strokeWidth={1.6} opacity={0.5} />
    <Clay d="M32 36C34 39 36 41 36 43.5a4 4 0 0 1-8 0C28 41 30 39 32 36Z" fill="cloud" shade="cloud-shade" sw={1.8} dx={-0.6} dy={-0.6} />
    <Hi cx={20} cy={31} rx={1.2} ry={2.8} rot={0} o={0.9} />
  </Svg>
);

// Bánh quy tròn bị cắn một miếng ở góc trên-phải.
const COOKIE_D = "M53.6 25.1A23 23 0 1 1 39.9 11.4A6 6 0 0 0 46.5 17A6 6 0 0 0 53.6 25.1Z";
const cookie = () => (
  <Svg>
    <Clay d={COOKIE_D} fill="fur" shade="fur-shade" />
    {[
      [24, 22, 3.2],
      [38, 29, 2.8],
      [20, 37, 3],
      [32, 44, 3.4],
      [45, 41, 2.6],
      [29, 32, 2],
    ].map(([x, y, r]) => (
      <Clay key={`${x}-${y}`} d={circleD(x, y, r)} fill="hair" shade="hair-shade" sw={1.4} dx={-0.6} dy={-0.6} />
    ))}
    <Hi cx={17} cy={26} rx={1.6} ry={4} rot={25} o={0.6} />
  </Svg>
);

/* -------------------------------- đồ chơi, đồ dùng -------------------------------- */

const ball = () => (
  <Svg>
    <Clay d="M32 10A23 23 0 0 0 32 56C22 44 22 22 32 10Z" fill="blue" shade="blue-shade" sw={0} />
    <Clay d="M32 10A23 23 0 0 1 32 56C42 44 42 22 32 10Z" fill="red" shade="red-shade" sw={0} />
    <Clay d="M32 10C22 22 22 44 32 56C42 44 42 22 32 10Z" fill="sun" shade="sun-shade" sw={0} />
    <path d="M32 10C22 22 22 44 32 56M32 10C42 22 42 44 32 56" fill="none" stroke={LINE} strokeWidth={2} />
    <circle cx={32} cy={33} r={23} fill="none" stroke={LINE} strokeWidth={2.5} />
    <Hi cx={18} cy={24} rx={2.6} ry={5.5} rot={30} />
  </Svg>
);

const pencil = () => (
  <Svg>
    <g transform="rotate(-45 32 32)">
      <Clay d="M14 25H10a4 4 0 0 0-4 4V35a4 4 0 0 0 4 4H14Z" fill="pink" shade="pink-shade" />
      <Clay d="M46 25L59 32L46 39Z" fill="fur" shade="fur-shade" />
      <path d="M54.5 29.6L59 32L54.5 34.4Z" fill={LINE} />
      <Clay d="M19 25H46V39H19Z" fill="sun" shade="sun-shade" />
      <path d="M20 32H45" stroke={ill("sun-shade")} strokeWidth={2} strokeLinecap="round" />
      <Clay d="M14 25H20V39H14Z" fill="stone" shade="stone-shade" sw={2.2} dx={-1} dy={-1} />
      <path d="M17 26.5V37.5" stroke={ill("stone-shade")} strokeWidth={1.4} />
      <Hi cx={32} cy={28} rx={9} ry={1.2} rot={0} o={0.8} />
    </g>
  </Svg>
);

const crayon = () => (
  <Svg>
    <g transform="rotate(-40 32 32)">
      <Clay d="M44 25L54 28a4 4 0 0 1 0 8L44 39Z" fill="red" shade="red-shade" />
      <Clay d="M10 23H45V41H10a4 4 0 0 1-4-4V27a4 4 0 0 1 4-4Z" fill="red" shade="red-shade" />
      <path d="M14 23.8V40.2M40 23.8V40.2" stroke={LINE} strokeWidth={2} />
      <path d="M17 32q3.5-4 7 0t7 0t7 0" fill="none" stroke={HI} strokeWidth={2.2} strokeLinecap="round" opacity={0.9} />
      <Hi cx={26} cy={26} rx={8} ry={1.2} rot={0} o={0.7} />
    </g>
  </Svg>
);

const STUD = (x: number, y: number) => `M${x - 5} ${y}v-4a5 2.2 0 0 1 10 0v4a5 2.2 0 0 1-10 0Z`;
const block = () => (
  <Svg>
    <Clay d="M8 30L20 19H56L44 30Z" fill="red" shade="red" sw={2.5} />
    <Clay d="M44 30L56 19V45L44 56Z" fill="red-shade" shade="red-shade" />
    {[
      [26, 24.5],
      [42, 24.5],
    ].map(([x, y]) => (
      <g key={x}>
        <Clay d={STUD(x, y)} fill="red" shade="red-shade" sw={2} dx={-1.5} dy={0} />
        <ellipse cx={x} cy={y - 4} rx={5} ry={2.2} fill={ill("red")} stroke={LINE} strokeWidth={2} />
      </g>
    ))}
    <Clay d="M8 30H44V56H8Z" fill="red" shade="red-shade" />
    <Hi cx={14} cy={38} rx={1.6} ry={4} rot={0} />
  </Svg>
);

const coin = () => (
  <Svg>
    <Clay d={circleD(32, 32, 24)} fill="sun" shade="sun-shade" />
    <circle cx={32} cy={32} r={17} fill="none" stroke={ill("sun-shade")} strokeWidth={2.4} />
    <Clay d={starD(32, 33, 10, 4.5)} fill="sun-shade" shade="orange" sw={2} dx={-1} dy={-1} />
    <Hi cx={19} cy={21} rx={2.2} ry={5} rot={40} />
  </Svg>
);

const gift = () => (
  <Svg>
    <Clay d="M31 20C24 10 14 10 15 16C16 21 25 21 31 20Z" fill="sun" shade="sun-shade" sw={2.2} />
    <Clay d="M33 20C40 10 50 10 49 16C48 21 39 21 33 20Z" fill="sun" shade="sun-shade" sw={2.2} />
    <Clay d="M11 31H53V55a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3Z" fill="red" shade="red-shade" />
    <Clay d="M7 22H57V32H7Z" fill="red" shade="red-shade" />
    <Clay d="M28 32H36V58H28Z" fill="sun" shade="sun-shade" sw={2} dx={-1.5} dy={0} />
    <Clay d="M28 22H36V32H28Z" fill="sun" shade="sun-shade" sw={2} dx={-1.5} dy={0} />
    <Clay d={circleD(32, 20, 3.6)} fill="sun" shade="sun-shade" sw={2} dx={-1} dy={-1} />
    <Hi cx={14} cy={38} rx={1.6} ry={4} rot={0} />
  </Svg>
);

const cup = () => (
  <Svg>
    <Stroke d="M34 16L38 6L48 3" color="red" w={3.2} />
    <Clay d="M16 21H48L44 57a3 3 0 0 1-3 2.6H23a3 3 0 0 1-3-2.6Z" fill="cloud" shade="cloud-shade" />
    <path d="M17.5 33H46.5L45.3 45H18.7Z" fill={ill("pink")} />
    <path d="M17.5 33H46.5M18.7 45H45.3" stroke={LINE} strokeWidth={1.6} opacity={0.5} />
    <Clay d="M15 14H49a3 3 0 0 1 3 3V19a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V17a3 3 0 0 1 3-3Z" fill="pink" shade="pink-shade" />
    <Hi cx={22} cy={28} rx={1.4} ry={3.4} rot={-5} o={0.9} />
  </Svg>
);

const umbrella = () => (
  <Svg>
    <Stroke d="M32 32V50a5 5 0 0 1-10 0" color="dark" w={3} />
    <Clay d="M5 32C5 17 17 8 32 8C47 8 59 17 59 32q-6.75-6-13.5 0q-6.75-6-13.5 0q-6.75-6-13.5 0q-6.75-6-13.5 0Z" fill="red" shade="red-shade" />
    <path d="M32 8C24 14 19 22 18.5 32M32 8C40 14 45 22 45.5 32M32 8V32" fill="none" stroke={ill("red-shade")} strokeWidth={2} strokeLinecap="round" />
    <Stroke d="M32 8V4" color="dark" w={2.5} />
    <Hi cx={16} cy={20} rx={2} ry={5} rot={45} />
  </Svg>
);

const calendar = () => (
  <Svg>
    <Clay d="M8 18H56V54a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4Z" fill="cloud" shade="cloud-shade" />
    <Clay d="M12 10H52a4 4 0 0 1 4 4V24H8V14a4 4 0 0 1 4-4Z" fill="red" shade="red-shade" />
    <Stroke d="M20 6V14M44 6V14" color="stone" w={3} />
    <path d="M24 33H40L30 51" fill="none" stroke={LINE} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    <Hi cx={15} cy={14} rx={1.2} ry={2.6} rot={30} o={0.7} />
  </Svg>
);

const lightbulb = () => (
  <Svg>
    <Stroke d="M9 9l4 4M55 9l-4 4M5 28h5M54 28h5" color="sun" w={2.6} />
    <Clay d="M32 5C44 5 51 14 51 25C51 33 45 37 42 43V46H22V43C19 37 13 33 13 25C13 14 20 5 32 5Z" fill="sun" shade="sun-shade" />
    <path d="M27 43V35L24 30M37 43V35L40 30M24 30q4 3 8 0q4 3 8 0" fill="none" stroke={ill("orange-shade")} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    <Clay d="M22 46H42V54H22Z" fill="stone" shade="stone-shade" sw={2.2} />
    <path d="M23 50H41" stroke={ill("stone-shade")} strokeWidth={1.8} />
    <Clay d="M26 54H38L36 59H28Z" fill="dark" shade="dark-shade" sw={2.2} dx={-1} dy={-1} />
    <Hi cx={22} cy={18} rx={2.6} ry={6} rot={30} o={0.85} />
  </Svg>
);

export const ART_KITCHEN: Record<string, () => ReactElement> = {
  banana,
  mango,
  watermelon,
  grapes,
  strawberry,
  carrot,
  corn,
  "rice-bowl": riceBowl,
  bread,
  milk,
  cookie,
  ball,
  pencil,
  crayon,
  block,
  coin,
  gift,
  cup,
  umbrella,
  calendar,
  lightbulb,
};

