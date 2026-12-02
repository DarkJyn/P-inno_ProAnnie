/**
 * Khóa hình của EduKit: dữ liệu và hàm THUẦN (không React, không tranh) để phía server và các luật
 * (diorama/state, rules) dùng được. Tranh SVG nằm ở index.tsx.
 */
export const PICTURE_CATEGORIES = {
  animals: {
    cat: "svg:cat", dog: "svg:dog", chicken: "svg:chicken", chick: "svg:chick", egg: "svg:egg", duck: "svg:duck", bird: "svg:bird",
    fish: "svg:fish", frog: "svg:frog", tadpole: "svg:tadpole", butterfly: "svg:butterfly", caterpillar: "svg:caterpillar",
    cocoon: "svg:cocoon", chrysalis: "svg:chrysalis", bee: "svg:bee", ant: "svg:ant", snail: "svg:snail", cow: "svg:cow", buffalo: "svg:buffalo",
    pig: "svg:pig", horse: "svg:horse", rabbit: "svg:rabbit", monkey: "svg:monkey", elephant: "svg:elephant", tiger: "svg:tiger",
    turtle: "svg:turtle", whale: "svg:whale",
    worm: "svg:worm", mouse: "svg:mouse", snake: "svg:snake", eagle: "svg:eagle", fox: "svg:fox",
  },
  plants: {
    seed: "svg:seed", sprout: "svg:sprout", plant: "svg:plant", tree: "svg:tree", leaf: "svg:leaf", flower: "svg:flower",
    sunflower: "svg:sunflower", rice: "svg:rice", cactus: "svg:cactus", mushroom: "svg:mushroom", root: "svg:root",
    "palm-tree": "svg:palm-tree", grass: "svg:grass",
  },
  food: {
    apple: "svg:apple", banana: "svg:banana", orange: "svg:orange", mango: "svg:mango", watermelon: "svg:watermelon", grapes: "svg:grapes",
    strawberry: "svg:strawberry", carrot: "svg:carrot", corn: "svg:corn", "rice-bowl": "svg:rice-bowl", bread: "svg:bread", milk: "svg:milk",
    candy: "svg:candy", cookie: "svg:cookie", cake: "svg:cake", pizza: "svg:pizza",
  },
  things: {
    ball: "svg:ball", balloon: "svg:balloon", star: "svg:star", pencil: "svg:pencil", book: "svg:book", crayon: "svg:crayon",
    block: "svg:block", coin: "svg:coin", gift: "svg:gift", cup: "svg:cup", "glass-water": "svg:glass-water",
    umbrella: "svg:umbrella", clock: "svg:clock", calendar: "svg:calendar", lightbulb: "svg:lightbulb", magnet: "svg:magnet",
    thermometer: "svg:thermometer", stone: "svg:stone", wood: "svg:wood", house: "svg:house", school: "svg:school", lantern: "svg:lantern",
    toothbrush: "svg:toothbrush", soap: "svg:soap", bed: "svg:bed", backpack: "svg:backpack", ruler: "svg:ruler",
  },
  weather: {
    sun: "svg:sun", cloud: "svg:cloud", rain: "svg:rain", "water-drop": "svg:water-drop", rainbow: "svg:rainbow", snow: "svg:snow",
    thunder: "svg:thunder", lightning: "svg:lightning", wind: "svg:wind", moon: "svg:moon", earth: "svg:earth", sea: "svg:sea",
    steam: "svg:steam", fire: "svg:fire", ice: "svg:ice", mountain: "svg:mountain", sunrise: "svg:sunrise", night: "svg:night",
    "hot-day": "svg:hot-day", "cold-day": "svg:cold-day",
  },
  body: {
    eye: "svg:eye", ear: "svg:ear", nose: "svg:nose", mouth: "svg:mouth", tooth: "svg:tooth", tongue: "svg:tongue", hand: "svg:hand",
    foot: "svg:foot", leg: "svg:leg", arm: "svg:arm", brain: "svg:brain", heart: "svg:heart", lungs: "svg:lungs", bone: "svg:bone",
    sleep: "svg:sleep", sneeze: "svg:sneeze", sick: "svg:sick", happy: "svg:happy", sad: "svg:sad", angry: "svg:angry",
    baby: "svg:baby", boy: "svg:boy", girl: "svg:girl", adult: "svg:adult", grandma: "svg:grandma", grandpa: "svg:grandpa",
    family: "svg:family",
  },
  vehicles: {
    car: "svg:car", bus: "svg:bus", bike: "svg:bike", motorbike: "svg:motorbike", train: "svg:train", plane: "svg:plane",
    boat: "svg:boat", ship: "svg:ship", "traffic-light": "svg:traffic-light", rocket: "svg:rocket",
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

const KNOWN: ReadonlySet<string> = new Set(Object.values(PICTURE_CATEGORIES).flatMap((c) => Object.keys(c)));

/** Mọi khoá hình hợp lệ (≥ 60, không trùng). */
export const PICTURE_KEYS: readonly string[] = Object.freeze([...KNOWN]);

/** Bí danh (tiếng Anh/Việt thường gặp) → khoá chuẩn. Giúp LLM viết lệch vẫn ra hình đúng. */
const ALIASES: Record<string, string> = {
  kitten: "cat", puppy: "dog", hen: "chicken", rooster: "chicken", "water-buffalo": "buffalo",
  drop: "water-drop", water: "water-drop", raindrop: "water-drop", "rain-drop": "water-drop",
  cloudy: "cloud", rainy: "rain", sunny: "sun", storm: "thunder", ocean: "sea", river: "sea",
  vapor: "steam", vapour: "steam", "water-vapor": "steam", planet: "earth", world: "earth",
  tooth_brush: "toothbrush", teeth: "tooth", eyes: "eye", ears: "ear", hands: "hand", feet: "foot",
  person: "adult", man: "adult", woman: "adult", kid: "boy", child: "girl",
  bicycle: "bike", scooter: "motorbike", airplane: "plane", aeroplane: "plane", sailboat: "boat",
  seedling: "sprout", bean: "seed", flowers: "flower", blossom: "flower", lawn: "grass",
  earthworm: "worm", rat: "mouse", hawk: "eagle", "cỏ": "grass", "giun": "worm", "chuột": "mouse", "rắn": "snake",
  "đại-bàng": "eagle", "diều-hâu": "eagle", "cáo": "fox", "thước": "ruler", "thước-kẻ": "ruler",
  rock: "stone", bulb: "lightbulb", light: "lightbulb", gem: "star", sweets: "candy",
  pupa: "chrysalis", "nòng-nọc": "tadpole", "kén": "cocoon", "con-ếch": "frog", "giọt-nước": "water-drop",
  "hơi-nước": "steam", "bánh": "cake", "răng": "tooth", "phổi": "lungs", "tim": "heart", "trái-tim": "heart",
  bowl: "rice-bowl", glass: "glass-water", "water-glass": "glass-water",
  // tiếng Việt không dấu / có dấu phổ biến
  "táo": "apple", tao: "apple", "chuối": "banana", "cam": "orange", "xoài": "mango",
  "mèo": "cat", "chó": "dog", "gà": "chicken", "cá": "fish", "ếch": "frog", "bướm": "butterfly",
  "cây": "tree", "hoa": "flower", "lá": "leaf", "hạt": "seed", "mây": "cloud", "mưa": "rain",
  "nắng": "sun", "mặt-trời": "sun", "mặt-trăng": "moon", "trăng": "moon", "sao": "star",
  "nước": "water-drop", "bốc-hơi": "steam", "nảy-mầm": "sprout", "trái-đất": "earth", "cầu-vồng": "rainbow", "tuyết": "snow",
  "gió": "wind", "biển": "sea", "sâu-bướm": "caterpillar", "hạt-giống": "seed", "ngôi-sao": "star", "quả-bóng": "ball", "nhộng": "chrysalis", "gà-con": "chick", "rễ": "root", "núi": "mountain",
  "kẹo": "candy", "bóng": "ball", "bút": "pencil", "sách": "book", "xe": "car", "trứng": "egg",
};

export function normalizePictureKey(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");
}

/** Khóa chuẩn của thư viện (sau bí danh và số nhiều đơn giản), hoặc null nếu là khóa lạ. */
export function canonicalPictureKey(raw: unknown): string | null {
  const key = normalizePictureKey(raw);
  if (!key) return null;
  if (KNOWN.has(key)) return key;
  const alias = ALIASES[key];
  if (alias && KNOWN.has(alias)) return alias;
  // số nhiều đơn giản: apples → apple
  if (key.endsWith("s") && KNOWN.has(key.slice(0, -1))) return key.slice(0, -1);
  return null;
}

const PICTO_RE = /\p{Extended_Pictographic}/u;

/** Khóa (hoặc emoji viết thẳng) mà thư viện vẽ được. */
export function isKnownPicture(raw: unknown): boolean {
  return canonicalPictureKey(raw) !== null || (PICTO_RE.test(String(raw)) && String(raw).length <= 16);
}

/**
 * Từ một chữ có bí danh nhưng trong câu thường mang nghĩa khác ("vì sao", "hạt mưa", "bóng đèn", "bánh xe"...).
 * Bộ đoán bỏ qua chúng khi đứng một mình: với bé chưa biết đọc, hình sai còn tệ hơn không có hình.
 */
const GUESS_SKIP: ReadonlySet<string> = new Set(["sao", "hạt", "bóng", "bánh", "cam", "tim", "xe", "tao", "bút", "sách", "lá", "cây", "hoa", "cá", "gà", "chó", "kén", "thước", "răng", "phổi"]);

/**
 * Đoán một khóa hình từ câu chữ tiếng Việt (nhãn của một bước): thử các cặp từ trước, rồi từng từ, theo thứ tự trong câu.
 * Dùng cho hình dự phòng dựng từ kế hoạch, khi không có AI chọn hình.
 */
export function guessPicture(text: unknown): string | null {
  const words = String(text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  // cặp từ trước (cụ thể hơn: "hơi nước", "bốc hơi"), rồi mới tới từng từ
  for (let i = 0; i + 1 < words.length; i++) {
    const hit = canonicalPictureKey(`${words[i]}-${words[i + 1]}`);
    if (hit) return hit;
  }
  for (const w of words) {
    if (GUESS_SKIP.has(w)) continue;
    const hit = canonicalPictureKey(w);
    if (hit) return hit;
  }
  return null;
}
