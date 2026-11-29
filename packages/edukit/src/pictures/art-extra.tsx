import type { ReactElement } from "react";
import { Clay, Face, HI, Hi, LINE, Stroke, Svg, circleD, ellipseD, ill, mirror } from "./kit";

/** Tranh SVG bổ sung (chuỗi thức ăn, đo lường) — cùng style với art.tsx (xem kit.tsx). */

const blade = (x: number, tx: number, ty: number, w = 4) =>
  `M${x - w} 55C${x - w} 44 ${tx - 3} ${ty + 12} ${tx} ${ty}C${tx + 2} ${ty + 12} ${x + w} 44 ${x + w} 55Z`;

const grass = () => (
  <Svg>
    <Clay d={blade(17, 7, 22)} fill="leaf" shade="leaf-shade" />
    <Clay d={blade(47, 57, 20)} fill="leaf" shade="leaf-shade" />
    <Clay d={blade(25, 20, 12)} fill="frog" shade="frog-shade" />
    <Clay d={blade(39, 45, 10)} fill="frog" shade="frog-shade" />
    <Clay d={blade(32, 32, 5, 5)} fill="leaf" shade="leaf-shade" />
    <Hi cx={30} cy={22} rx={1.4} ry={5} rot={0} />
    <Clay d="M6 58C6 52 14 50 32 50C50 50 58 52 58 58Z" fill="brown" shade="brown-shade" />
  </Svg>
);

const worm = () => {
  const body = "M8 47C12 37 20 37 24 45C28 53 36 53 40 41";
  return (
    <Svg>
      <g fill="none" strokeLinecap="round">
        <path d={body} stroke={LINE} strokeWidth={15} />
        <path d={body} stroke={ill("pink-shade")} strokeWidth={10.5} />
        <path d={body} stroke={ill("pink")} strokeWidth={6.5} transform="translate(-0.8 -1.6)" />
      </g>
      <path d="M17 36.5v7M25 44l-5 4M32 45.5v7" stroke={ill("pink-shade")} strokeWidth={2} strokeLinecap="round" />
      <Clay d={circleD(45, 30, 12)} fill="pink" shade="pink-shade" />
      <path d="M35 37q10 4 20-1" fill="none" stroke={ill("pink-shade")} strokeWidth={2} strokeLinecap="round" />
      <Hi cx={40} cy={23} rx={3.4} ry={1.7} />
      <Face x={46} y={28} gap={4.5} r={2.1} smile={2.4} />
    </Svg>
  );
};

const mouse = () => {
  const ear = (
    <>
      <Clay d={circleD(15, 20, 11)} fill="stone" shade="stone-shade" />
      <circle cx={15.5} cy={20.5} r={6.5} fill={ill("pink")} />
    </>
  );
  return (
    <Svg>
      <path d="M44 52C54 54 60 48 56 42C53 38 49 42 52 44" fill="none" stroke={LINE} strokeWidth={4.5} strokeLinecap="round" />
      <path d="M44 52C54 54 60 48 56 42C53 38 49 42 52 44" fill="none" stroke={ill("pink")} strokeWidth={2} strokeLinecap="round" />
      <Clay d={ellipseD(32, 50, 14, 9)} fill="stone" shade="stone-shade" />
      {ear}
      <g transform={mirror}>{ear}</g>
      <Clay d="M32 20C44 20 49 28 48 35C47 43 38 47 32 49C26 47 17 43 16 35C15 28 20 20 32 20Z" fill="stone" shade="stone-shade" />
      <Hi cx={23} cy={27} rx={3.6} ry={1.8} />
      <Face x={32} y={32} gap={6} r={2.3} smile={0} mouthY={41} />
      <path d="M8 38l10 1.5M9 45l9-3M56 38l-10 1.5M55 45l-9-3" stroke={LINE} strokeWidth={1.5} strokeLinecap="round" />
      <circle cx={32} cy={41} r={2.6} fill={ill("pink-shade")} stroke={LINE} strokeWidth={1.4} />
      <path d="M29.5 45q2.5 2 5 0" fill="none" stroke={LINE} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
};

const snake = () => (
  <Svg>
    <Clay d="M12 53C6 55 4 58 7 59C10 60 14 58 16 56Z" fill="leaf" shade="leaf-shade" sw={2.2} dx={-1} dy={-1} />
    <Clay d={ellipseD(33, 50, 24, 9)} fill="leaf" shade="leaf-shade" />
    <Clay d={ellipseD(33, 40, 17, 7.5)} fill="frog" shade="frog-shade" />
    <Clay d="M22 38C20 30 22 26 26 24L40 28C38 32 38 36 42 40Z" fill="frog" shade="frog-shade" />
    <path d="M22 51l3-3M33 52l3-3M44 51l3-3M28 41l3-3M39 41l3-3" stroke={ill("leaf-shade")} strokeWidth={2.2} strokeLinecap="round" />
    <Clay d={ellipseD(32, 20, 14, 11)} fill="frog" shade="frog-shade" />
    <Hi cx={24} cy={14} rx={3.4} ry={1.7} />
    <Face x={32} y={18} gap={5.5} r={2.6} smile={3} />
  </Svg>
);

const eagle = () => {
  const wing = <Clay d="M23 30C12 26 4 32 4 42C4 48 7 52 10 54C12 48 16 46 20 48C22 44 23 38 23 30Z" fill="brown-shade" shade="hair" />;
  return (
    <Svg>
      <Clay d="M26 50L22 60H42L38 50Z" fill="cloud" shade="cloud-shade" sw={2.2} dx={-1} dy={-1} />
      {wing}
      <g transform={mirror}>{wing}</g>
      <Clay d={ellipseD(32, 40, 13, 15)} fill="brown" shade="brown-shade" />
      <path d="M26 42q3 3 6 0q3 3 6 0M28 48q2 2 4 0q2 2 4 0" fill="none" stroke={ill("brown-shade")} strokeWidth={1.8} strokeLinecap="round" />
      <Stroke d="M27 54v3M37 54v3" color="sun" w={2.5} />
      <Clay d={circleD(32, 19, 12)} fill="cloud" shade="cloud-shade" />
      <Hi cx={25} cy={13} rx={3.2} ry={1.7} o={1} />
      <path d="M22 16l6 2M42 16l-6 2" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
      <Face x={32} y={20} gap={5} r={2.2} smile={0} cheeks={false} />
      <Clay d="M27 23H37C38 27 36 31 32 33C32 30 30 29 28 28C27 27 27 25 27 23Z" fill="sun" shade="sun-shade" sw={2} dx={-1} dy={-1} />
      <ellipse cx={23} cy={25} rx={2.4} ry={1.5} fill={ill("cheek")} opacity={0.75} />
      <ellipse cx={41} cy={25} rx={2.4} ry={1.5} fill={ill("cheek")} opacity={0.75} />
    </Svg>
  );
};

const fox = () => {
  const ear = (
    <>
      <Clay d="M13 28L12 8L28 18Z" fill="orange" shade="orange-shade" />
      <path d="M16 23.5l-.6-9.5 7.4 5.4Z" fill={ill("cream")} />
    </>
  );
  return (
    <Svg>
      {ear}
      <g transform={mirror}>{ear}</g>
      <Clay d="M32 16C47 16 57 22 57 32C57 43 40 54 32 56C24 54 7 43 7 32C7 22 17 16 32 16Z" fill="orange" shade="orange-shade" />
      <Clay d="M8 34C16 38 25 41 32 41C39 41 48 38 56 34C53 45 40 54 32 56C24 54 11 45 8 34Z" fill="cloud" shade="cloud-shade" sw={2.2} dx={-1} dy={-1.5} />
      <Hi cx={20} cy={23} rx={4} ry={2} />
      <Face x={32} y={31} gap={8} r={2.4} smile={0} mouthY={37} />
      <ellipse cx={32} cy={45} rx={3.8} ry={2.7} fill={LINE} />
      <circle cx={30.8} cy={44.2} r={0.9} fill={HI} />
      <path d="M29 50q3 2.4 6 0" fill="none" stroke={LINE} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
};

const ruler = () => (
  <Svg>
    <g transform="rotate(-30 32 32)">
      <Clay d="M6 24H58a3 3 0 0 1 3 3V39a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V27a3 3 0 0 1 3-3Z" fill="sun" shade="sun-shade" />
      <path
        d="M10 24.5v9M20 24.5v9M30 24.5v9M40 24.5v9M50 24.5v9M15 24.5v5M25 24.5v5M35 24.5v5M45 24.5v5M55 24.5v5"
        stroke={LINE}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Hi cx={32} cy={38} rx={20} ry={1.2} rot={0} o={0.7} />
    </g>
  </Svg>
);

export const ART_EXTRA: Record<string, () => ReactElement> = {
  grass,
  worm,
  mouse,
  snake,
  eagle,
  fox,
  ruler,
};
