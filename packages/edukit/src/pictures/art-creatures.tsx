import type { ReactElement } from "react";
import { BigEye, Clay, Face, HI, Hi, LINE, Stroke, Svg, SW, circleD, ellipseD, f, ill, mirror } from "./kit";

/** Tranh SVG nhóm "creatures" — cùng style với art.tsx (xem kit.tsx). Khoá trùng PICTURE_CATEGORIES. */

/* ------------------------------- động vật -------------------------------- */

const chicken = () => (
  <Svg>
    <Stroke d="M27 50v8M37 50v8M23 58h8M33 58h8" color="orange" w={2.5} />
    <Clay d="M44 32C44 20 52 12 58 14C61 18 60 28 56 36Z" fill="cloud" shade="cloud-shade" />
    <Clay d={ellipseD(32, 39, 20, 14)} fill="cloud" shade="cloud-shade" />
    <Clay d="M15 13c-1-5 3-6 4-2 1-5 6-5 6 0 2-3 6-1 4 4Z" fill="red" shade="red-shade" sw={2} dx={-1} dy={-1} />
    <Clay d={circleD(21, 23, 9.5)} fill="cloud" shade="cloud-shade" />
    <Clay d="M12 22L5 25L12 28Z" fill="orange" shade="orange-shade" sw={2} dx={-1} dy={-1} />
    <Clay d="M13 28c0 4 1 7 3 7s2-4 1-7Z" fill="red" shade="red-shade" sw={1.8} dx={-0.8} dy={-0.8} />
    <path d="M44 40c-4-7-15-7-20-2 4 6 14 7 20 2Z" fill={ill("cloud-shade")} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
    <Hi cx={18} cy={17} rx={3} ry={1.7} o={1} />
    <circle cx={20} cy={21} r={2.2} fill={LINE} />
    <circle cx={20.8} cy={20.2} r={0.8} fill={HI} />
    <ellipse cx={24} cy={27} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.8} />
  </Svg>
);

const bee = () => {
  // Thân bầu dục (32,38) rx20 ry15; sọc = dải cắt theo cung elip.
  const h = (x: number) => 15 * Math.sqrt(1 - ((x - 32) / 20) ** 2);
  const band = (a: number, b: number) =>
    `M${a} ${f(38 - h(a))}A20 15 0 0 1 ${b} ${f(38 - h(b))}V${f(38 + h(b))}A20 15 0 0 1 ${a} ${f(38 + h(a))}Z`;
  return (
    <Svg>
      <Clay d={ellipseD(26, 16, 6.5, 10)} fill="cloud" shade="sky" transform="rotate(-25 26 16)" sw={2.2} />
      <Clay d={ellipseD(39, 16, 6.5, 10)} fill="cloud" shade="sky" transform="rotate(25 39 16)" sw={2.2} />
      <Clay d="M50 34L60 38L50 42Z" fill="dark" shade="dark-shade" sw={2} dx={-1} dy={-1} />
      <path d="M17 27c-3-6-6-10-10-11M24 25c0-6 1-11 4-13" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
      <circle cx={7} cy={16} r={2.4} fill={LINE} />
      <circle cx={28} cy={12} r={2.4} fill={LINE} />
      <Clay d={ellipseD(32, 38, 20, 15)} fill="sun" shade="sun-shade" />
      <path d={band(31, 37)} fill={ill("dark")} />
      <path d={band(42, 47)} fill={ill("dark")} />
      <path d={ellipseD(32, 38, 20, 15)} fill="none" stroke={LINE} strokeWidth={SW} />
      <Hi cx={20} cy={29} rx={3.6} ry={1.8} />
      <Face x={21} y={37} gap={4} r={1.9} smile={2.2} />
    </Svg>
  );
};

const ant = () => (
  <Svg>
    <Stroke d="M27 42l-6 13M31 43v13M35 42l6 13" color="dark" w={2.2} />
    <path d="M13 24c-2-6-5-9-9-10M20 23c1-6 4-9 8-10" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    <circle cx={4} cy={14} r={2.2} fill={LINE} />
    <circle cx={28} cy={13} r={2.2} fill={LINE} />
    <Clay d={ellipseD(47, 38, 13, 11)} fill="dark" shade="dark-shade" />
    <Clay d={ellipseD(31, 38, 7.5, 6.5)} fill="dark" shade="dark-shade" />
    <Clay d={circleD(16, 33, 10)} fill="dark" shade="dark-shade" />
    <Hi cx={44} cy={32} rx={3.6} ry={1.8} o={0.45} />
    <Hi cx={12} cy={27} rx={2.6} ry={1.4} o={0.45} />
    <BigEye cx={14} cy={32} r={4} />
    <path d="M12 38q3 3 7 0" fill="none" stroke={HI} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const snail = () => (
  <Svg>
    <Stroke d="M11 31L7 19M17 31L21 19" color="fur-shade" w={2.2} />
    <Clay d={circleD(7, 18, 3)} fill="dark" shade="dark-shade" sw={1.8} dx={-0.8} dy={-0.8} />
    <Clay d={circleD(21, 18, 3)} fill="dark" shade="dark-shade" sw={1.8} dx={-0.8} dy={-0.8} />
    <Clay d="M8 48C8 43 12 42 16 45H44C52 45 58 49 60 54H12C9 54 8 51 8 48Z" fill="fur" shade="fur-shade" />
    <Clay d={circleD(14, 38, 8.5)} fill="fur" shade="fur-shade" />
    <Face x={14} y={37} gap={3.2} r={1.6} smile={2} />
    <Clay d={circleD(38, 32, 16)} fill="orange" shade="orange-shade" />
    <path
      d="M38 32a2 2 0 0 1 4 0a4 4 0 0 1-8 0a5.5 5.5 0 0 1 11 0a7 7 0 0 1-14 0a8.5 8.5 0 0 1 17 0"
      fill="none"
      stroke={ill("orange-shade")}
      strokeWidth={2.6}
      strokeLinecap="round"
    />
    <Hi cx={29} cy={22} rx={3.6} ry={1.8} />
  </Svg>
);

const cow = () => (
  <Svg>
    <Clay d="M21 15C17 13 15 9 16 5C19 7 23 10 25 13Z" fill="cream" shade="cream-shade" sw={2.2} dx={-1} dy={-1} />
    <Clay d="M21 15C17 13 15 9 16 5C19 7 23 10 25 13Z" fill="cream" shade="cream-shade" sw={2.2} dx={-1} dy={-1} transform={mirror} />
    <Clay d={ellipseD(11, 25, 8, 4.5)} fill="cloud" shade="cloud-shade" transform="rotate(20 11 25)" />
    <Clay d={ellipseD(11, 25, 8, 4.5)} fill="cloud" shade="cloud-shade" transform={`${mirror} rotate(20 11 25)`} />
    <Clay d="M32 11C44 11 49 19 49 29C49 36 47 40 47 46H17C17 40 15 36 15 29C15 19 20 11 32 11Z" fill="cloud" shade="cloud-shade" />
    <ellipse cx={40} cy={22} rx={6} ry={5} fill={ill("dark")} />
    <ellipse cx={22} cy={17} rx={3.6} ry={3} fill={ill("dark")} />
    <Hi cx={23} cy={25} rx={3} ry={1.6} o={1} />
    <Face x={32} y={29} gap={8} r={2.4} smile={0} cheeks={false} />
    <Clay d={ellipseD(32, 46, 15, 10)} fill="pink" shade="pink-shade" />
    <ellipse cx={26} cy={45} rx={2.2} ry={3} fill={LINE} />
    <ellipse cx={38} cy={45} rx={2.2} ry={3} fill={LINE} />
    <path d="M28 51q4 3 8 0" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const buffalo = () => {
  const horn = "M24 16C14 20 5 15 4 5C9 11 15 12 23 10Z";
  return (
    <Svg>
      <Clay d={horn} fill="cream" shade="cream-shade" />
      <Clay d={horn} fill="cream" shade="cream-shade" transform={mirror} />
      <Clay d={ellipseD(12, 27, 7, 4)} fill="dark" shade="dark-shade" transform="rotate(20 12 27)" />
      <Clay d={ellipseD(12, 27, 7, 4)} fill="dark" shade="dark-shade" transform={`${mirror} rotate(20 12 27)`} />
      <Clay d="M32 11C43 11 48 18 48 28C48 35 46 40 46 46H18C18 40 16 35 16 28C16 18 21 11 32 11Z" fill="dark" shade="dark-shade" />
      <Hi cx={24} cy={18} rx={3.4} ry={1.7} o={0.45} />
      <BigEye cx={25} cy={28} r={3.8} />
      <BigEye cx={39} cy={28} r={3.8} />
      <Clay d={ellipseD(32, 46, 13, 9.5)} fill="stone" shade="stone-shade" />
      <ellipse cx={27} cy={45} rx={2} ry={2.8} fill={LINE} />
      <ellipse cx={37} cy={45} rx={2} ry={2.8} fill={LINE} />
      <path d="M28 51q4 3 8 0" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
};

const pig = () => (
  <Svg>
    <Clay d="M15 24L13 7L29 16Z" fill="pink" shade="pink-shade" />
    <Clay d="M15 24L13 7L29 16Z" fill="pink" shade="pink-shade" transform={mirror} />
    <Clay d={ellipseD(32, 37, 21, 19)} fill="pink" shade="pink-shade" />
    <Hi cx={20} cy={27} rx={4} ry={2} />
    <Face x={32} y={31} gap={9} r={2.4} smile={0} />
    <Clay d={ellipseD(32, 41, 9, 6.5)} fill="pink" shade="pink-shade" />
    <ellipse cx={29} cy={41} rx={1.6} ry={2.4} fill={LINE} />
    <ellipse cx={35} cy={41} rx={1.6} ry={2.4} fill={LINE} />
    <path d="M29 50q3 2.4 6 0" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const horse = () => (
  <Svg>
    <Clay d="M28 10C40 4 50 16 53 32C55 42 55 52 55 58H46Z" fill="hair" shade="hair-shade" />
    <Clay d="M30 14L33 3L39 13Z" fill="brown" shade="brown-shade" sw={2.2} dx={-1} dy={-1} />
    <Clay
      d="M38 14C46 22 50 40 50 58H24C26 50 26 45 24 41C20 43 16 45 12 44C6 43 5 37 8 32L18 16C23 10 32 10 38 14Z"
      fill="brown"
      shade="brown-shade"
    />
    <Clay d="M26 12C22 12 19 16 20 20C24 18 28 16 30 13Z" fill="hair" shade="hair-shade" sw={2} dx={-1} dy={-1} />
    <Clay d={ellipseD(12, 38, 7, 6)} fill="fur" shade="fur-shade" sw={2.2} transform="rotate(-25 12 38)" />
    <Hi cx={34} cy={24} rx={3.4} ry={1.8} rot={50} />
    <circle cx={10} cy={36} r={1.4} fill={LINE} />
    <path d="M10 42q3 2 6 0" fill="none" stroke={LINE} strokeWidth={1.8} strokeLinecap="round" />
    <circle cx={25} cy={23} r={2.3} fill={LINE} />
    <circle cx={25.8} cy={22.2} r={0.8} fill={HI} />
    <ellipse cx={24} cy={30} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.8} />
  </Svg>
);

const rabbit = () => {
  const ear = (
    <>
      <Clay d={ellipseD(23, 18, 6, 14)} fill="cloud" shade="cloud-shade" transform="rotate(-10 23 18)" />
      <ellipse cx={23} cy={19} rx={2.6} ry={9} fill={ill("pink")} transform="rotate(-10 23 18)" />
    </>
  );
  return (
    <Svg>
      {ear}
      <g transform={mirror}>{ear}</g>
      <Clay d={ellipseD(32, 41, 19, 16)} fill="cloud" shade="cloud-shade" />
      <Hi cx={21} cy={32} rx={4} ry={2} o={1} />
      <Face x={32} y={38} gap={7.5} r={2.4} smile={0} mouthY={47} />
      <path d="M29.5 43h5l-2.5 2.6Z" fill={ill("pink-shade")} stroke={LINE} strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M28 47q2 2 4 0q2 2 4 0" fill="none" stroke={LINE} strokeWidth={1.8} strokeLinecap="round" />
      <path d="M30 49h4v3.4h-4Z" fill={HI} stroke={LINE} strokeWidth={1.4} strokeLinejoin="round" />
    </Svg>
  );
};

const monkey = () => {
  const ear = (
    <>
      <Clay d={circleD(11, 32, 7.5)} fill="brown" shade="brown-shade" />
      <circle cx={11.5} cy={32.5} r={3.8} fill={ill("fur")} />
    </>
  );
  return (
    <Svg>
      {ear}
      <g transform={mirror}>{ear}</g>
      <Clay d={circleD(32, 32, 21)} fill="brown" shade="brown-shade" />
      <Clay
        d="M32 25C35 17 47 18 46 30C51 38 45 52 32 52C19 52 13 38 18 30C17 18 29 17 32 25Z"
        fill="fur"
        shade="fur-shade"
        sw={2.2}
        dx={-1.5}
        dy={-2}
      />
      <Hi cx={20} cy={18} rx={4} ry={2} />
      <Face x={32} y={31} gap={6} r={2.4} smile={0} cheeks={false} />
      <circle cx={30} cy={39} r={1.1} fill={LINE} />
      <circle cx={34} cy={39} r={1.1} fill={LINE} />
      <path d="M25 43q7 6 14 0" fill="none" stroke={LINE} strokeWidth={2.2} strokeLinecap="round" />
      <ellipse cx={21} cy={40} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.8} />
      <ellipse cx={43} cy={40} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.8} />
    </Svg>
  );
};

const elephant = () => {
  const ear = (
    <>
      <Clay d="M22 18C10 10 2 20 3 32C4 44 14 48 22 40Z" fill="stone" shade="stone-shade" />
      <path d="M18 23C11 19 7 25 8 32C9 38 14 41 18 37Z" fill={ill("pink")} opacity={0.8} />
    </>
  );
  return (
    <Svg>
      {ear}
      <g transform={mirror}>{ear}</g>
      <Clay d="M27 36C27 46 25 52 29 57C32 61 39 60 40 55C37 56 34 55 34 51L37 36Z" fill="stone" shade="stone-shade" />
      <Clay d="M25 38C20 41 18 46 19 51C23 50 26 46 28 41Z" fill="cream" shade="cream-shade" sw={2} dx={-1} dy={-1} />
      <Clay d="M25 38C20 41 18 46 19 51C23 50 26 46 28 41Z" fill="cream" shade="cream-shade" sw={2} dx={-1} dy={-1} transform={mirror} />
      <Clay d={ellipseD(32, 30, 15, 15)} fill="stone" shade="stone-shade" />
      <path d="M28 46h6M28 51h5" stroke={ill("stone-shade")} strokeWidth={2} strokeLinecap="round" />
      <Hi cx={24} cy={21} rx={3.6} ry={1.8} />
      <Face x={32} y={29} gap={6.5} r={2.3} smile={0} />
    </Svg>
  );
};

const tiger = () => {
  const half = (
    <>
      <Clay d={circleD(15, 17, 7.5)} fill="orange" shade="orange-shade" />
      <circle cx={15.5} cy={17.5} r={3.6} fill={ill("cream")} />
    </>
  );
  return (
    <Svg>
      {half}
      <g transform={mirror}>{half}</g>
      <Clay d={ellipseD(32, 36, 22, 19)} fill="orange" shade="orange-shade" />
      <path d="M29 17.5L32 24L35 17.5ZM22 20l3 5 2-6ZM42 20l-3 5-2-6Z" fill={LINE} />
      <path d="M10.5 31L19 33L10.5 36ZM12 41L19 40L14 45ZM53.5 31L45 33L53.5 36ZM52 41L45 40L50 45Z" fill={LINE} />
      <Clay d="M32 40C36 37 44 38 44 44C44 50 36 51 32 48C28 51 20 50 20 44C20 38 28 37 32 40Z" fill="cream" shade="cream-shade" sw={2} dx={-1} dy={-1.5} />
      <Hi cx={22} cy={25} rx={3.6} ry={1.8} />
      <Face x={32} y={32} gap={7.5} r={2.4} smile={0} cheeks={false} />
      <path d="M29.5 40h5l-2.5 2.6Z" fill={ill("pink-shade")} stroke={LINE} strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M28 46q2 2 4 0q2 2 4 0" fill="none" stroke={LINE} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
};

const turtle = () => (
  <Svg>
    <Clay d={ellipseD(21, 51, 6, 5)} fill="frog" shade="frog-shade" />
    <Clay d={ellipseD(44, 51, 6, 5)} fill="frog" shade="frog-shade" />
    <Clay d="M54 44L61 47L54 49Z" fill="frog" shade="frog-shade" sw={2} dx={-1} dy={-1} />
    <Clay d={ellipseD(14, 37, 8.5, 8)} fill="frog" shade="frog-shade" />
    <Clay d="M18 46C18 26 26 16 37 16C49 16 57 26 57 46Z" fill="leaf" shade="leaf-shade" />
    <path
      d="M31 28L37 24L43 28L43 35L37 39L31 35ZM37 24V17M43 28L52 24M43 35L53 40M37 39V46M31 35L22 40M31 28L23 24"
      fill="none"
      stroke={ill("leaf-shade")}
      strokeWidth={2.4}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
    <Clay d="M16 44H58a3 3 0 0 1 0 6H16a3 3 0 0 1 0-6Z" fill="sun" shade="sun-shade" sw={2.2} dx={-1} dy={-1.2} />
    <Hi cx={26} cy={23} rx={3.6} ry={1.8} />
    <Face x={13} y={35} gap={3.2} r={1.8} smile={2.2} cheeks={false} />
  </Svg>
);

const whale = () => (
  <Svg>
    <Stroke d="M26 18V10M26 11c-2-4-7-5-10-2M26 11c2-4 7-5 10-2" color="sky" w={3} />
    <Clay d="M47 38C53 36 54 30 53 25C49 25 46 21 47 17C51 17 54 20 55 23C56 19 59 16 62 17C62 21 60 25 56 26C57 34 54 42 47 44Z" fill="blue" shade="blue-shade" />
    <Clay d="M6 37C6 25 17 19 30 19C44 19 51 28 51 37C51 45 45 51 33 51H18C10 51 6 45 6 37Z" fill="blue" shade="blue-shade" />
    <path d="M8 42C14 49 32 52 44 47C34 45 20 45 8 42Z" fill={ill("sky")} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
    <Hi cx={22} cy={25} rx={4} ry={2} />
    <circle cx={16} cy={33} r={2.3} fill={LINE} />
    <circle cx={16.8} cy={32.2} r={0.8} fill={HI} />
    <ellipse cx={19} cy={39} rx={2.6} ry={1.7} fill={ill("cheek")} opacity={0.8} />
    <path d="M9 38q3 2.4 6 0" fill="none" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

/* -------------------------------- cây cối -------------------------------- */

const sunflower = () => (
  <Svg>
    <Stroke d="M32 38V60" color="leaf-shade" w={3.5} />
    <Clay d="M32 52C26 42 16 44 14 48C18 54 28 56 32 52Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <Clay d="M32 48C38 38 48 40 50 44C46 50 36 52 32 48Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    {Array.from({ length: 12 }, (_, i) => (
      <Clay key={i} d={ellipseD(32, 12, 4.6, 7.5)} fill="sun" shade="sun-shade" sw={2.2} transform={`rotate(${i * 30} 32 25)`} dx={-1} dy={-1.5} />
    ))}
    <Clay d={circleD(32, 25, 10)} fill="brown" shade="brown-shade" />
    <Hi cx={27} cy={20} rx={2.4} ry={1.3} o={0.6} />
    <Face x={32} y={24} gap={3.4} r={1.6} smile={2.2} cheeks={false} />
  </Svg>
);

const RICE_GRAINS: [number, number, number][] = [
  [37, 12, -60],
  [42, 9, -20],
  [47, 11, 10],
  [50, 16, 30],
  [44, 15, 40],
  [53, 21, 15],
  [48, 21, 50],
  [54, 27, 5],
  [50, 28, 40],
  [54, 33, 0],
];
const RICE_GRAINS_2: [number, number, number][] = [
  [21, 18, 40],
  [16, 17, 10],
  [12, 20, -20],
  [16, 23, -40],
  [10, 26, -5],
  [13, 29, -40],
  [9, 32, 0],
];

const rice = () => (
  <Svg>
    <Clay d="M30 60C26 48 18 42 6 42C16 38 28 44 33 56Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <Stroke d="M30 60C30 40 32 22 38 12C42 9 48 10 51 16" color="leaf-shade" w={2.4} />
    <Stroke d="M26 60C26 44 24 30 22 20C20 17 15 16 12 21" color="leaf-shade" w={2.4} />
    {[...RICE_GRAINS, ...RICE_GRAINS_2].map(([x, y, r], i) => (
      <Clay key={i} d={ellipseD(x, y, 2.6, 4)} fill="sun" shade="sun-shade" sw={1.8} dx={-0.8} dy={-1} transform={`rotate(${r} ${x} ${y})`} />
    ))}
    <Clay d="M32 60C36 46 46 40 58 40C48 36 36 42 30 54Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <Hi cx={41} cy={9} rx={1.4} ry={0.8} o={0.9} />
  </Svg>
);

const cactus = () => (
  <Svg>
    <Clay d="M25 38H18a5 5 0 0 1-5-5V24a4 4 0 0 1 8 0V30H25Z" fill="frog" shade="frog-shade" />
    <Clay d="M39 32H44V20a4 4 0 0 1 8 0V28a5 5 0 0 1-5 5H39Z" fill="frog" shade="frog-shade" />
    <Clay d="M24 48V18a8 8 0 0 1 16 0V48Z" fill="frog" shade="frog-shade" />
    <path d="M32 14V44" stroke={ill("frog-shade")} strokeWidth={2.2} strokeLinecap="round" />
    <path d="M27 22l-2-1M37 28l2-1M27 34l-2-1M37 40l2-1M17 27l-2-1M48 23l2-1" stroke={LINE} strokeWidth={1.6} strokeLinecap="round" />
    <Hi cx={28} cy={17} rx={1.6} ry={3.4} rot={10} />
    <Clay d={circleD(32, 9, 3.6)} fill="pink" shade="pink-shade" sw={2} dx={-1} dy={-1} />
    <Clay d="M19 50H45L41 60H23Z" fill="orange" shade="orange-shade" />
    <Clay d="M15 45H49V51H15Z" fill="orange" shade="orange-shade" sw={2.2} dx={-1} dy={-1.5} />
  </Svg>
);

const mushroom = () => (
  <Svg>
    <Clay d="M24 36C24 46 22 54 25 58H39C42 54 40 46 40 36Z" fill="cream" shade="cream-shade" />
    <Clay d="M6 38C6 18 18 8 32 8C46 8 58 18 58 38C58 42 54 42 32 42C10 42 6 42 6 38Z" fill="red" shade="red-shade" />
    <circle cx={32} cy={18} r={5} fill={ill("cloud")} stroke={LINE} strokeWidth={1.8} />
    <circle cx={17} cy={29} r={4} fill={ill("cloud")} stroke={LINE} strokeWidth={1.8} />
    <circle cx={46} cy={29} r={4.5} fill={ill("cloud")} stroke={LINE} strokeWidth={1.8} />
    <circle cx={31} cy={33} r={2.6} fill={ill("cloud")} stroke={LINE} strokeWidth={1.6} />
    <Hi cx={18} cy={18} rx={4} ry={2} />
    <path d="M14 60c2-4 4-4 6 0M44 60c2-4 4-4 6 0" fill="none" stroke={ill("leaf-shade")} strokeWidth={2.4} strokeLinecap="round" />
  </Svg>
);

const palmTree = () => (
  <Svg>
    <Clay d="M6 58C10 50 54 50 58 58Z" fill="cream" shade="cream-shade" />
    <Clay d="M25 56C25 42 29 30 34 21L40 23C35 31 33 43 35 56Z" fill="brown" shade="brown-shade" />
    <path d="M28 48h6M29 40h5M31 32h5" stroke={ill("brown-shade")} strokeWidth={2} strokeLinecap="round" />
    <Clay d="M37 20C28 30 20 32 14 40C16 30 24 22 36 18Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <Clay d="M37 20C46 26 50 32 52 40C46 34 42 30 36 23Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <Clay d="M37 20C28 10 16 10 7 18C17 16 27 18 37 22Z" fill="leaf" shade="leaf-shade" />
    <Clay d="M37 20C46 10 56 10 60 20C52 16 45 18 37 22Z" fill="leaf" shade="leaf-shade" />
    <Clay d="M37 20C34 10 28 5 21 4C27 9 32 14 36 22Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <Clay d="M37 20C40 10 46 5 53 5C47 10 42 14 38 22Z" fill="leaf" shade="leaf-shade" sw={2.2} />
    <Clay d={circleD(34, 24, 3.2)} fill="brown" shade="brown-shade" sw={2} dx={-1} dy={-1} />
    <Clay d={circleD(40, 25, 3.2)} fill="brown" shade="brown-shade" sw={2} dx={-1} dy={-1} />
    <Hi cx={17} cy={14} rx={3} ry={1.4} rot={-15} />
  </Svg>
);

export const ART_CREATURES: Record<string, () => ReactElement> = {
  chicken,
  bee,
  ant,
  snail,
  cow,
  buffalo,
  pig,
  horse,
  rabbit,
  monkey,
  elephant,
  tiger,
  turtle,
  whale,
  sunflower,
  rice,
  cactus,
  mushroom,
  "palm-tree": palmTree,
};
