import type { ReactElement } from "react";
import type { AnnieState } from "../../theme";
import "./annie.css";

/** Vietnamese accessible names, one per state. */
export const annieLabels: Record<AnnieState, string> = {
  idle: "Annie đang chờ bé",
  listening: "Annie đang nghe bé nói",
  thinking: "Annie đang suy nghĩ",
  speaking: "Annie đang nói",
  happy: "Annie đang rất vui",
};

/** 5-point star path centred at (cx, cy). */
function star(cx: number, cy: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
}

const LINE = "var(--ek-annie-line, #1f2a44)";
const SKIN = "var(--ek-annie-skin, #ffd9bf)";
const SKIN_SHADE = "var(--ek-annie-skin-shade, #f7c2a0)";
const HAIR = "var(--ek-annie-hair, #3b2a26)";
const SHIRT = "var(--ek-annie-shirt, #2f5bea)";
const CLIP = "var(--ek-annie-clip, #ffc93c)";
const CHEEK = "var(--ek-annie-cheek, #ff8fb1)";
const WHITE = "var(--ek-color-surface, #ffffff)";

function Eyes({ state }: { state: AnnieState }): ReactElement {
  if (state === "happy") {
    // closed, smiling eyes ^ ^
    return (
      <g className="ek-annie__eyes" fill="none" stroke={LINE} strokeWidth={5} strokeLinecap="round">
        <path d="M71 102 Q80 91 89 102" />
        <path d="M111 102 Q120 91 129 102" />
      </g>
    );
  }
  // pupils look up-right while thinking, wide while listening
  const dx = state === "thinking" ? 3 : 0;
  const dy = state === "thinking" ? -4 : 0;
  const ry = state === "listening" ? 10 : 9;
  return (
    <g className="ek-annie__eyes">
      <ellipse cx={80} cy={100} rx={7.5} ry={ry} fill={LINE} />
      <ellipse cx={120} cy={100} rx={7.5} ry={ry} fill={LINE} />
      <circle cx={82.5 + dx} cy={96 + dy} r={2.8} fill={WHITE} />
      <circle cx={122.5 + dx} cy={96 + dy} r={2.8} fill={WHITE} />
    </g>
  );
}

function Mouth({ state }: { state: AnnieState }): ReactElement {
  switch (state) {
    case "speaking":
      return (
        <g className="ek-annie__mouth">
          <ellipse cx={100} cy={126} rx={9} ry={7} fill={LINE} />
          <ellipse cx={100} cy={129.5} rx={5} ry={2.6} fill={CHEEK} />
        </g>
      );
    case "happy":
      return (
        <g className="ek-annie__mouth">
          <path d="M84 118 Q100 140 116 118 Z" fill={LINE} stroke={LINE} strokeWidth={3} strokeLinejoin="round" />
          <path d="M92 127 Q100 133 108 127 Q100 124 92 127 Z" fill={CHEEK} />
        </g>
      );
    case "thinking":
      return (
        <g className="ek-annie__mouth" fill="none" stroke={LINE} strokeWidth={4} strokeLinecap="round">
          <path d="M94 124 Q102 129 110 122" />
        </g>
      );
    case "listening":
      return (
        <g className="ek-annie__mouth" fill="none" stroke={LINE} strokeWidth={4} strokeLinecap="round">
          <path d="M91 122 Q100 129 109 122" />
        </g>
      );
    default:
      return (
        <g className="ek-annie__mouth" fill="none" stroke={LINE} strokeWidth={4} strokeLinecap="round">
          <path d="M88 121 Q100 132 112 121" />
        </g>
      );
  }
}

function Effects({ state }: { state: AnnieState }): ReactElement | null {
  switch (state) {
    case "listening":
      return (
        <g className="ek-annie__fx" aria-hidden="true">
          <path className="ek-annie__wave" d="M166 84 Q174 100 166 116" />
          <path className="ek-annie__wave" d="M176 76 Q188 100 176 124" />
          <path className="ek-annie__wave" d="M184 70 Q197 100 184 130" />
        </g>
      );
    case "thinking":
      return (
        <g className="ek-annie__fx" aria-hidden="true">
          <circle className="ek-annie__bubble" cx={154} cy={50} r={4} />
          <circle className="ek-annie__bubble" cx={164} cy={38} r={6} />
          <rect className="ek-annie__bubble" x={150} y={6} width={48} height={26} rx={13} />
          <g>
            <circle className="ek-annie__dot" cx={163} cy={19} r={4} />
            <circle className="ek-annie__dot" cx={174} cy={19} r={4} />
            <circle className="ek-annie__dot" cx={185} cy={19} r={4} />
          </g>
        </g>
      );
    case "happy":
      return (
        <g className="ek-annie__fx" aria-hidden="true">
          <path className="ek-annie__sparkle" d={star(24, 54, 11, 5)} />
          <path className="ek-annie__sparkle" d={star(178, 40, 9, 4)} />
          <path className="ek-annie__sparkle" d={star(182, 132, 8, 3.5)} />
        </g>
      );
    default:
      return null;
  }
}

/**
 * Annie — ProAnnie's original mascot: a round-faced girl with a bob, two little buns,
 * a yellow star hair clip and a blue shirt. Pure inline SVG (no network), animated per state.
 */
export function AnnieAvatar({ state, size = 160 }: { state: AnnieState; size?: number }): ReactElement {
  const label = annieLabels[state] ?? annieLabels.idle;
  return (
    <svg
      className={`ek-annie ek-annie--${state}`}
      data-state={state}
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title>{label}</title>
      <circle className="ek-annie__halo" cx={100} cy={104} r={92} />
      <g className="ek-annie__figure">
        {/* body */}
        <rect x={91} y={136} width={18} height={18} rx={6} fill={SKIN_SHADE} />
        <path d="M38 200 C38 166 64 148 100 148 C136 148 162 166 162 200 Z" fill={SHIRT} stroke={LINE} strokeWidth={4} strokeLinejoin="round" />
        <path d="M84 150 Q100 170 116 150" fill={WHITE} stroke={LINE} strokeWidth={4} strokeLinejoin="round" />
        <path d={star(100, 182, 9, 4)} fill={CLIP} stroke={LINE} strokeWidth={2.5} strokeLinejoin="round" />

        <g className="ek-annie__head">
          {/* buns + back hair */}
          <circle cx={60} cy={46} r={15} fill={HAIR} stroke={LINE} strokeWidth={4} />
          <circle cx={140} cy={46} r={15} fill={HAIR} stroke={LINE} strokeWidth={4} />
          <path
            d="M44 102 C40 56 68 34 100 34 C132 34 160 56 156 102 L157 128 C152 138 140 138 136 130 L64 130 C60 138 48 138 43 128 Z"
            fill={HAIR}
            stroke={LINE}
            strokeWidth={4}
            strokeLinejoin="round"
          />
          {/* face */}
          <circle cx={100} cy={97} r={50} fill={SKIN} stroke={LINE} strokeWidth={4} />
          {/* fringe */}
          <path
            d="M50 94 C48 62 70 44 100 44 C130 44 152 62 150 94 C140 80 124 72 106 72 C110 78 109 83 107 86 C96 74 72 76 50 94 Z"
            fill={HAIR}
            stroke={LINE}
            strokeWidth={4}
            strokeLinejoin="round"
          />
          {/* star clip */}
          <path d={star(136, 62, 11, 5)} fill={CLIP} stroke={LINE} strokeWidth={3} strokeLinejoin="round" />
          {/* cheeks */}
          <ellipse cx={69} cy={117} rx={9} ry={5.5} fill={CHEEK} opacity={0.7} />
          <ellipse cx={131} cy={117} rx={9} ry={5.5} fill={CHEEK} opacity={0.7} />
          <Eyes state={state} />
          <Mouth state={state} />
        </g>
      </g>
      <Effects state={state} />
    </svg>
  );
}
