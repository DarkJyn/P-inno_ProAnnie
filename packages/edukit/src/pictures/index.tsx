import type { CSSProperties, ReactElement } from "react";
import { ART } from "./art";

/**
 * Thư viện hình nội bộ của EduKit (không tải ảnh mạng).
 * Mỗi khoá ổn định → tranh SVG vẽ tay v2 (pictures/art.tsx, cho các khoá hay dùng) hoặc emoji (đuôi dài, phông emoji hệ thống).
 * Khoá viết thường, nối bằng "-". Khoá lạ → hình dấu hỏi dễ thương.
 */
export const PICTURE_CATEGORIES = {
  animals: {
    cat: "svg:cat", dog: "svg:dog", chicken: "🐔", chick: "svg:chick", egg: "svg:egg", duck: "svg:duck", bird: "svg:bird",
    fish: "svg:fish", frog: "svg:frog", tadpole: "svg:tadpole", butterfly: "svg:butterfly", caterpillar: "svg:caterpillar",
    cocoon: "svg:cocoon", chrysalis: "svg:chrysalis", bee: "🐝", ant: "🐜", snail: "🐌", cow: "🐮", buffalo: "🐃",
    pig: "🐷", horse: "🐴", rabbit: "🐰", monkey: "🐵", elephant: "🐘", tiger: "🐯",
    turtle: "🐢", whale: "🐳",
  },
  plants: {
    seed: "svg:seed", sprout: "svg:sprout", plant: "svg:plant", tree: "svg:tree", leaf: "svg:leaf", flower: "svg:flower",
    sunflower: "🌻", rice: "🌾", cactus: "🌵", mushroom: "🍄", root: "svg:root",
    "palm-tree": "🌴",
  },
  food: {
    apple: "svg:apple", banana: "🍌", orange: "svg:orange", mango: "🥭", watermelon: "🍉", grapes: "🍇",
    strawberry: "🍓", carrot: "🥕", corn: "🌽", "rice-bowl": "🍚", bread: "🍞", milk: "🥛",
    candy: "svg:candy", cookie: "🍪", cake: "svg:cake", pizza: "svg:pizza",
  },
  things: {
    ball: "⚽", balloon: "svg:balloon", star: "svg:star", pencil: "✏️", book: "svg:book", crayon: "🖍️",
    block: "🧱", coin: "🪙", gift: "🎁", cup: "🥤", "glass-water": "svg:glass-water",
    umbrella: "☂️", clock: "svg:clock", calendar: "📅", lightbulb: "💡", magnet: "🧲",
    thermometer: "🌡️", stone: "svg:stone", wood: "svg:wood", house: "svg:house", school: "🏫", lantern: "🏮",
    toothbrush: "🪥", soap: "🧼", bed: "🛏️", backpack: "🎒",
  },
  weather: {
    sun: "svg:sun", cloud: "svg:cloud", rain: "svg:rain", "water-drop": "svg:water-drop", rainbow: "svg:rainbow", snow: "svg:snow",
    thunder: "⛈️", lightning: "⚡", wind: "🌬️", moon: "svg:moon", earth: "🌏", sea: "svg:sea",
    steam: "svg:steam", fire: "🔥", ice: "🧊", mountain: "⛰️", sunrise: "🌅", night: "🌃",
    "hot-day": "🥵", "cold-day": "🥶",
  },
  body: {
    eye: "👁️", ear: "👂", nose: "👃", mouth: "👄", tooth: "svg:tooth", tongue: "👅", hand: "✋",
    foot: "🦶", leg: "🦵", arm: "💪", brain: "🧠", heart: "svg:heart", lungs: "svg:lungs", bone: "🦴",
    sleep: "😴", sneeze: "🤧", sick: "🤒", happy: "😊", sad: "😢", angry: "😠",
    baby: "👶", boy: "👦", girl: "👧", adult: "🧑", grandma: "👵", grandpa: "👴",
    family: "👨‍👩‍👧",
  },
  vehicles: {
    car: "🚗", bus: "🚌", bike: "🚲", motorbike: "🛵", train: "🚆", plane: "✈️",
    boat: "⛵", ship: "🚢", "traffic-light": "🚦", rocket: "🚀",
  },
  shapes: {
    circle: "svg:circle", square: "svg:square", triangle: "svg:triangle", rectangle: "svg:rectangle",
  },
  symbols: {
    check: "svg:check", cross: "svg:cross", "arrow-up": "svg:arrow-up", "arrow-down": "svg:arrow-down",
    "arrow-right": "svg:arrow-right", plus: "svg:plus", minus: "svg:minus", sparkle: "svg:sparkle",
  },
} as const satisfies Record<string, Record<string, string>>;

export type PictureCategory = keyof typeof PICTURE_CATEGORIES;

const MAP: Record<string, string> = Object.assign({}, ...Object.values(PICTURE_CATEGORIES));

/** Mọi khoá hình hợp lệ (≥ 60, không trùng). */
export const PICTURE_KEYS: readonly string[] = Object.freeze(
  Object.values(PICTURE_CATEGORIES).flatMap((c) => Object.keys(c)),
);

/** Bí danh (tiếng Anh/Việt thường gặp) → khoá chuẩn. Giúp LLM viết lệch vẫn ra hình đúng. */
const ALIASES: Record<string, string> = {
  kitten: "cat", puppy: "dog", hen: "chicken", rooster: "chicken", "water-buffalo": "buffalo",
  drop: "water-drop", water: "water-drop", raindrop: "water-drop", "rain-drop": "water-drop",
  cloudy: "cloud", rainy: "rain", sunny: "sun", storm: "thunder", ocean: "sea", river: "sea",
  vapor: "steam", vapour: "steam", "water-vapor": "steam", planet: "earth", world: "earth",
  tooth_brush: "toothbrush", teeth: "tooth", eyes: "eye", ears: "ear", hands: "hand", feet: "foot",
  person: "adult", man: "adult", woman: "adult", kid: "boy", child: "girl",
  bicycle: "bike", scooter: "motorbike", airplane: "plane", aeroplane: "plane", sailboat: "boat",
  seedling: "sprout", bean: "seed", flowers: "flower", blossom: "flower", grass: "rice",
  rock: "stone", bulb: "lightbulb", light: "lightbulb", gem: "star", sweets: "candy",
  pupa: "chrysalis", "nòng-nọc": "tadpole", "kén": "cocoon", "con-ếch": "frog", "giọt-nước": "water-drop",
  "hơi-nước": "steam", "bánh": "cake", "răng": "tooth", "phổi": "lungs", "tim": "heart", "trái-tim": "heart",
  bowl: "rice-bowl", glass: "glass-water", "water-glass": "glass-water",
  // tiếng Việt không dấu / có dấu phổ biến
  "táo": "apple", tao: "apple", "chuối": "banana", "cam": "orange", "xoài": "mango",
  "mèo": "cat", "chó": "dog", "gà": "chicken", "cá": "fish", "ếch": "frog", "bướm": "butterfly",
  "cây": "tree", "hoa": "flower", "lá": "leaf", "hạt": "seed", "mây": "cloud", "mưa": "rain",
  "nắng": "sun", "mặt-trời": "sun", "mặt-trăng": "moon", "trăng": "moon", "sao": "star",
  "kẹo": "candy", "bóng": "ball", "bút": "pencil", "sách": "book", "xe": "car", "trứng": "egg",
};

export function normalizePictureKey(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");
}

const PICTO_RE = /\p{Extended_Pictographic}/u;

/** Khoá → nguồn hình ("emoji" | "svg:<tên>" | null nếu không biết). */
export function resolvePicture(raw: unknown): string | null {
  const key = normalizePictureKey(raw);
  if (!key) return null;
  if (MAP[key]) return MAP[key];
  if (ALIASES[key] && MAP[ALIASES[key]]) return MAP[ALIASES[key]];
  // số nhiều đơn giản: apples → apple
  if (key.endsWith("s") && MAP[key.slice(0, -1)]) return MAP[key.slice(0, -1)];
  // LLM lỡ viết thẳng emoji → dùng luôn
  if (PICTO_RE.test(String(raw)) && String(raw).length <= 16) return String(raw).trim();
  return null;
}

export function isKnownPicture(raw: unknown): boolean {
  return resolvePicture(raw) !== null;
}

const INK = "var(--ek-color-ink, #1F2A44)";

const SVGS: Record<string, () => ReactElement> = {
  ...ART,
  unknown: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="34" r="26" fill="var(--ek-color-secondary, #FFC93C)" />
      <circle cx="32" cy="34" r="26" fill="none" stroke={INK} strokeWidth="3" />
      <path d="M24 26c0-5 4-8 8.5-8S41 21 41 25.5c0 6-8 6.5-8 12.5" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <circle cx="33" cy="46" r="3.2" fill={INK} />
      <circle cx="19" cy="40" r="3" fill="var(--ek-color-accent, #FF8FB1)" opacity=".7" />
      <circle cx="45" cy="40" r="3" fill="var(--ek-color-accent, #FF8FB1)" opacity=".7" />
    </svg>
  ),
  circle: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="26" fill="var(--ek-color-cat-1, #FF6B6B)" stroke={INK} strokeWidth="3" />
    </svg>
  ),
  square: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <rect x="8" y="8" width="48" height="48" rx="3" fill="var(--ek-color-cat-2, #FFA94D)" stroke={INK} strokeWidth="3" />
    </svg>
  ),
  triangle: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <path d="M32 6L59 56H5z" fill="var(--ek-color-cat-3, #FFD43B)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  ),
  rectangle: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <rect x="2" y="16" width="60" height="32" rx="3" fill="var(--ek-color-cat-4, #69DB7C)" stroke={INK} strokeWidth="3" />
    </svg>
  ),
  check: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="var(--ek-color-success, #15803D)" />
      <path d="M18 33l9 9 19-20" stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  cross: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="var(--ek-color-danger, #D92D20)" />
      <path d="M22 22l20 20M42 22L22 42" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
    </svg>
  ),
};

export const EMOJI_FONT =
  '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla","Segoe UI Symbol",sans-serif';

/**
 * Glyph thuần (không animation), lấp đầy hộp `size` px. Dùng nội bộ trong mọi component.
 */
export function PictureGlyph({
  name,
  size = 64,
  title,
  style,
}: {
  name: unknown;
  size?: number;
  title?: string;
  style?: CSSProperties;
}) {
  const src = resolvePicture(name);
  const box: CSSProperties = {
    width: size,
    height: size,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flex: "none",
    lineHeight: 1,
    ...style,
  };
  const a11y = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
  if (src && !src.startsWith("svg:")) {
    return (
      <span className="ek-glyph" data-picture={normalizePictureKey(name)} style={{ ...box, fontSize: size * 0.82, fontFamily: EMOJI_FONT }} {...a11y}>
        {src}
      </span>
    );
  }
  const Art = SVGS[src ? src.slice(4) : "unknown"] ?? SVGS.unknown;
  return (
    <span className="ek-glyph" data-picture={src ? normalizePictureKey(name) : "unknown"} data-art={src && ART[src.slice(4)] ? "v2" : undefined} style={box} {...a11y}>
      <Art />
    </span>
  );
}
