import type { CSSProperties, ReactElement } from "react";

/**
 * Thư viện hình nội bộ của EduKit (không tải ảnh mạng).
 * Mỗi khoá ổn định → emoji (hiển thị bằng phông emoji hệ thống) hoặc SVG vẽ tay.
 * Khoá viết thường, nối bằng "-". Khoá lạ → hình dấu hỏi dễ thương.
 */
export const PICTURE_CATEGORIES = {
  animals: {
    cat: "🐱", dog: "🐶", chicken: "🐔", chick: "🐤", egg: "🥚", duck: "🦆", bird: "🐦",
    fish: "🐟", frog: "🐸", tadpole: "svg:tadpole", butterfly: "🦋", caterpillar: "🐛",
    cocoon: "svg:cocoon", bee: "🐝", ant: "🐜", snail: "🐌", cow: "🐮", buffalo: "🐃",
    pig: "🐷", horse: "🐴", rabbit: "🐰", monkey: "🐵", elephant: "🐘", tiger: "🐯",
    turtle: "🐢", whale: "🐳",
  },
  plants: {
    seed: "svg:seed", sprout: "🌱", plant: "🪴", tree: "🌳", leaf: "🍃", flower: "🌸",
    sunflower: "🌻", rice: "🌾", cactus: "🌵", mushroom: "🍄", root: "svg:root",
    "palm-tree": "🌴",
  },
  food: {
    apple: "🍎", banana: "🍌", orange: "🍊", mango: "🥭", watermelon: "🍉", grapes: "🍇",
    strawberry: "🍓", carrot: "🥕", corn: "🌽", "rice-bowl": "🍚", bread: "🍞", milk: "🥛",
    candy: "🍬", cookie: "🍪", cake: "🍰",
  },
  things: {
    ball: "⚽", balloon: "🎈", star: "⭐", pencil: "✏️", book: "📕", crayon: "🖍️",
    block: "🧱", coin: "🪙", gift: "🎁", cup: "🥤", "glass-water": "svg:glass-water",
    umbrella: "☂️", clock: "⏰", calendar: "📅", lightbulb: "💡", magnet: "🧲",
    thermometer: "🌡️", stone: "🪨", wood: "🪵", house: "🏠", school: "🏫", lantern: "🏮",
    toothbrush: "🪥", soap: "🧼", bed: "🛏️", backpack: "🎒",
  },
  weather: {
    sun: "☀️", cloud: "☁️", rain: "🌧️", "water-drop": "💧", rainbow: "🌈", snow: "❄️",
    thunder: "⛈️", lightning: "⚡", wind: "🌬️", moon: "🌙", earth: "🌏", sea: "🌊",
    steam: "svg:steam", fire: "🔥", ice: "🧊", mountain: "⛰️", sunrise: "🌅", night: "🌃",
    "hot-day": "🥵", "cold-day": "🥶",
  },
  body: {
    eye: "👁️", ear: "👂", nose: "👃", mouth: "👄", tooth: "🦷", tongue: "👅", hand: "✋",
    foot: "🦶", leg: "🦵", arm: "💪", brain: "🧠", heart: "❤️", lungs: "🫁", bone: "🦴",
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
    check: "svg:check", cross: "svg:cross", "arrow-up": "⬆️", "arrow-down": "⬇️",
    "arrow-right": "➡️", plus: "➕", minus: "➖", sparkle: "✨",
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
  seed: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <ellipse cx="32" cy="36" rx="15" ry="20" transform="rotate(-20 32 36)" fill="#A86B3C" stroke={INK} strokeWidth="2.5" />
      <path d="M28 24c3 6 3 14 0 22" stroke="#7A4A26" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  ),
  root: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <path d="M32 6v20" stroke="#3FA34D" strokeWidth="5" strokeLinecap="round" />
      <path d="M32 26v30M32 34l-12 12M32 34l12 10M32 44l-8 12M32 44l9 11" stroke="#A86B3C" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M10 26h44" stroke="#7A4A26" strokeWidth="3" strokeDasharray="4 4" />
    </svg>
  ),
  tadpole: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <path d="M30 32c10-8 20 2 30-4" stroke="#3B4A3F" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="22" cy="32" r="13" fill="#4C5E50" stroke={INK} strokeWidth="2.5" />
      <circle cx="18" cy="28" r="3" fill="#fff" />
      <circle cx="18" cy="28" r="1.5" fill={INK} />
    </svg>
  ),
  cocoon: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <path d="M32 4v8" stroke="#7A4A26" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="32" cy="36" rx="13" ry="24" fill="#B7D77A" stroke={INK} strokeWidth="2.5" />
      <path d="M22 28h20M21 38h22M23 48h18" stroke="#7FA64A" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),
  steam: () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      {[18, 32, 46].map((x) => (
        <path key={x} d={`M${x} 56c-6-8 6-12 0-20s6-12 0-24`} stroke="#9BB8D3" strokeWidth="5" fill="none" strokeLinecap="round" />
      ))}
    </svg>
  ),
  "glass-water": () => (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <path d="M16 8h32l-4 50H20z" fill="#EAF6FF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M18.5 26h27l-2.6 30H21z" fill="#5EC2F2" />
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
  const svg = SVGS[src ? src.slice(4) : "unknown"] ?? SVGS.unknown;
  return (
    <span className="ek-glyph" data-picture={src ? normalizePictureKey(name) : "unknown"} style={box} {...a11y}>
      {svg()}
    </span>
  );
}
