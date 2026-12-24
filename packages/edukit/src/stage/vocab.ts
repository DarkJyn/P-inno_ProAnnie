/**
 * Từ điển tiếng Việt → khóa hình, cho MỌI khóa trong PICTURE_CATEGORIES. Thuần, không React / three.
 * Nguyên tắc: hình sai tệ hơn không có hình, nên từ đa nghĩa phải đi kèm loại từ ("quả cam", "con bò").
 */
import { canonicalPictureKey, normalizePictureKey, type PictureCategory, PICTURE_CATEGORIES } from "../pictures/keys";
import type { PropKey } from "./types";

type Names = Record<string, string>;

/** khóa → "tên chính|tên khác|...". Tên đầu tiên dùng làm nhãn gửi về Annie. */
const NAMES: { [C in PictureCategory]: Record<keyof (typeof PICTURE_CATEGORIES)[C], string> } = {
  animals: {
    cat: "con mèo|mèo", dog: "con chó|chó", chicken: "con gà|gà trống|gà mái|chú gà", chick: "gà con", egg: "quả trứng|trứng",
    duck: "con vịt|vịt", bird: "con chim|chim", fish: "con cá|cá", frog: "con ếch|ếch", tadpole: "nòng nọc", butterfly: "con bướm|bướm",
    caterpillar: "sâu bướm|con sâu|chú sâu", cocoon: "cái kén|kén", chrysalis: "con nhộng|nhộng", bee: "con ong|ong", ant: "con kiến|kiến",
    snail: "ốc sên", cow: "con bò|bò sữa|đàn bò|chú bò", buffalo: "con trâu|trâu", pig: "con lợn|con heo|lợn|heo", horse: "con ngựa|ngựa",
    rabbit: "con thỏ|thỏ", monkey: "con khỉ|khỉ", elephant: "con voi|voi", tiger: "con hổ|con cọp|hổ|cọp", turtle: "con rùa|rùa",
    whale: "cá voi", worm: "con giun|giun", mouse: "con chuột|chuột", snake: "con rắn", eagle: "chim đại bàng|đại bàng|diều hâu",
    fox: "con cáo|cáo",
  },
  plants: {
    seed: "hạt giống|gieo hạt|hạt mầm", sprout: "mầm cây|nảy mầm|mọc mầm|cái mầm", plant: "cây con", tree: "cái cây|cây xanh|cây to|cây lớn",
    leaf: "chiếc lá|lá cây", flower: "bông hoa|cây hoa|hoa", sunflower: "hoa hướng dương|hướng dương", rice: "cây lúa|bông lúa|lúa",
    cactus: "cây xương rồng|xương rồng", mushroom: "cây nấm|nấm", root: "rễ cây|rễ", "palm-tree": "cây dừa|cây cọ", grass: "bãi cỏ|cỏ",
  },
  food: {
    apple: "quả táo|táo", banana: "quả chuối|chuối", orange: "quả cam|trái cam", mango: "quả xoài|xoài", watermelon: "quả dưa hấu|dưa hấu",
    grapes: "chùm nho|quả nho|nho", strawberry: "quả dâu|dâu tây|trái dâu", carrot: "củ cà rốt|cà rốt", corn: "bắp ngô|ngô|bắp",
    "rice-bowl": "bát cơm|chén cơm|cơm", bread: "bánh mì", milk: "hộp sữa|ly sữa|sữa", candy: "cái kẹo|viên kẹo|kẹo",
    cookie: "cái bánh|bánh quy|chiếc bánh", cake: "bánh kem|bánh sinh nhật|bánh gato", pizza: "bánh pizza|pizza",
  },
  things: {
    ball: "quả bóng|trái bóng", balloon: "bóng bay|quả bóng bay|bong bóng bay", star: "ngôi sao|ông sao", pencil: "bút chì",
    book: "quyển sách|cuốn sách|sách", crayon: "bút sáp|bút màu", block: "khối gỗ|khối vuông", coin: "đồng xu", gift: "hộp quà|món quà",
    cup: "cái cốc|cái ly|cái tách", "glass-water": "cốc nước|ly nước", umbrella: "cái ô|cái dù", clock: "đồng hồ", calendar: "tờ lịch|quyển lịch|cuốn lịch",
    lightbulb: "bóng đèn", magnet: "nam châm", thermometer: "nhiệt kế", stone: "hòn đá|viên đá|cục đá", wood: "khúc gỗ|gỗ",
    house: "ngôi nhà|căn nhà|cái nhà", school: "ngôi trường|trường học", lantern: "đèn lồng|lồng đèn", toothbrush: "bàn chải",
    soap: "xà phòng|xà bông", bed: "cái giường|giường", backpack: "cặp sách|ba lô|đi học", ruler: "thước kẻ|cái thước",
  },
  weather: {
    sun: "mặt trời|ông mặt trời|nắng", cloud: "đám mây|mây", rain: "cơn mưa|mưa", "water-drop": "giọt nước|nước", rainbow: "cầu vồng",
    snow: "tuyết", thunder: "sấm|tiếng sấm|cơn bão|bão", lightning: "tia chớp|chớp|sét", wind: "cơn gió|gió", moon: "mặt trăng|ông trăng|trăng",
    earth: "trái đất|quả đất", sea: "biển", steam: "hơi nước", fire: "ngọn lửa|lửa", ice: "nước đá|cục băng|tảng băng|băng đá",
    mountain: "ngọn núi|núi", sunrise: "bình minh", night: "ban đêm|đêm", "hot-day": "trời nóng", "cold-day": "trời lạnh",
  },
  body: {
    eye: "con mắt|đôi mắt|mắt", ear: "cái tai|đôi tai|tai", nose: "cái mũi|mũi", mouth: "cái miệng|miệng", tooth: "cái răng|răng",
    tongue: "cái lưỡi|lưỡi", hand: "bàn tay|tay", foot: "bàn chân", leg: "cái chân|đôi chân|chân", arm: "cánh tay", brain: "bộ não|não",
    heart: "trái tim|quả tim|tim", lungs: "lá phổi|phổi", bone: "khúc xương|xương", sleep: "đi ngủ|ngủ", sneeze: "hắt hơi", sick: "bị ốm|ốm",
    happy: "vui vẻ|vui", sad: "buồn bã|buồn", angry: "tức giận|giận", baby: "em bé", boy: "bạn nam|bạn trai|bé trai", girl: "bạn nữ|bạn gái|bé gái",
    adult: "người lớn", grandma: "bà ngoại|bà nội|người bà|bà cụ", grandpa: "ông ngoại|ông nội|người ông|ông cụ", family: "gia đình",
  },
  vehicles: {
    car: "ô tô|xe hơi", bus: "xe buýt", bike: "xe đạp", motorbike: "xe máy", train: "tàu hỏa|xe lửa|đoàn tàu", plane: "máy bay",
    boat: "con thuyền|thuyền", ship: "tàu thủy|con tàu", "traffic-light": "đèn giao thông|đèn đỏ", rocket: "tên lửa",
  },
  shapes: {
    circle: "hình tròn|vòng tròn", square: "hình vuông", triangle: "hình tam giác|tam giác", rectangle: "hình chữ nhật|chữ nhật",
  },
  symbols: {
    check: "dấu tích", cross: "dấu gạch chéo", "arrow-up": "mũi tên lên", "arrow-down": "mũi tên xuống", "arrow-right": "mũi tên phải",
    plus: "dấu cộng", minus: "dấu trừ", sparkle: "lấp lánh",
  },
};

/** Chỉ nhận khi CẢ cụm chữ đúng bằng từ này (một mình trong câu dễ mang nghĩa khác). */
const EXACT: Names = {
  gà: "chicken", cây: "tree", lá: "leaf", bà: "grandma", ông: "grandpa", sao: "star", sâu: "caterpillar", bò: "cow", nhà: "house",
  trường: "school", đá: "stone", thước: "ruler", rắn: "snake", bóng: "ball", cốc: "cup", bút: "pencil",
};

/** Cụm có chứa tên vật nhưng nghĩa khác (hoặc là con vật chưa có hình): nuốt cả cụm, không ra hình. */
const BLOCKED = (
  "vì sao|tại sao|làm sao|ra sao|màu cam|màu lá cây|màu nước biển|cá sấu|cá heo|cá ngựa|cá mập|cá nhân|ngựa vằn|chuột túi|chó sói|" +
  "chim cánh cụt|bò sát|gấu trúc|hoa quả|kiến thức|báo cáo|quảng cáo|kích thước|biển báo|đất sét|chớp mắt|mắt cá|lưỡi liềm|" +
  "bắp tay|bắp chân|bánh xe|cô dâu|đất nước|buồn ngủ|buồn cười|chân núi|chân trời|tai nạn|đá bóng"
).split("|");

const LOOKUP = new Map<string, PropKey | null>();
const LABEL = new Map<PropKey, string>();
for (const category of Object.values(NAMES)) {
  for (const [key, list] of Object.entries(category as Names)) {
    const names = list.split("|");
    LABEL.set(key, names[0]!);
    for (const n of names) LOOKUP.set(n, key);
  }
}
for (const n of BLOCKED) LOOKUP.set(n, null);
/** Loại từ đứng trước tên vật. */
const CLASSIFIERS: ReadonlySet<string> = new Set(["con", "cái", "quả", "trái", "bông", "chiếc", "cây", "hình", "ngôi", "chú", "bạn", "viên", "quyển", "cuốn"]);
const LONGEST = Math.max(...[...LOOKUP.keys()].map((n) => n.split(" ").length));

export const tokens = (text: unknown): string[] =>
  typeof text === "string"
    ? text
        .normalize("NFC")
        .toLowerCase()
        .split(/[^\p{L}\p{M}\p{N}]+/u)
        .filter(Boolean)
    : [];

export interface Hit {
  at: number;
  length: number;
  key: PropKey;
}

/** Mọi tên vật trong câu, theo thứ tự; cùng chỗ thì tên dài hơn thắng. */
export function hitsIn(words: readonly string[]): Hit[] {
  const out: Hit[] = [];
  const longestAt = (at: number) => {
    for (let length = Math.min(LONGEST, words.length - at); length > 0; length--) {
      const key = LOOKUP.get(words.slice(at, at + length).join(" "));
      if (key !== undefined) return { length, key };
    }
    return null;
  };
  for (let at = 0; at < words.length; ) {
    const match = longestAt(at);
    // "con cá sấu", "con gà con": cụm dài bắt đầu ngay sau loại từ thắng "con cá", "con gà"
    const inner = CLASSIFIERS.has(words[at]!) ? longestAt(at + 1) : null;
    if (!match || (inner && inner.length > 1 && inner.length >= match.length)) {
      at += 1;
      continue;
    }
    if (match.key) out.push({ at, length: match.length, key: match.key });
    at += match.length;
  }
  return out;
}

/** Cả câu là một từ chỉ-nhận-một-mình, hoặc là khóa tiếng Anh. */
function whole(text: unknown): PropKey | null {
  const joined = tokens(text).join(" ");
  if (Object.hasOwn(EXACT, joined)) return EXACT[joined]!;
  // chỉ khóa tiếng Anh: bí danh tiếng Việt của keys.ts ("cam", "xe") quá mơ hồ
  const raw = normalizePictureKey(text);
  const key = /^[a-z-]+$/.test(raw) ? canonicalPictureKey(raw) : null;
  return key && (key === raw || `${key}s` === raw) ? key : null;
}

/** Tên tiếng Việt → khóa. Tên đứng sớm nhất thắng; cùng chỗ thì tên dài hơn thắng. */
export function propOf(text: string): PropKey | null {
  return hitsIn(tokens(text))[0]?.key ?? whole(text);
}

/** Mọi khóa được nhắc trong câu, không lặp. */
export function propsOf(text: string): PropKey[] {
  return [...new Set(hitsIn(tokens(text)).map((h) => h.key))];
}


/**
 * Đáp án chỉ là tên MỘT vật (kèm loại từ). "Nước và nắng" (hai vật) hay "Làm kén" (hành động) → null.
 */
export function nounOf(text: string): PropKey | null {
  const words = tokens(text);
  const hits = hitsIn(words);
  if (hits.length === 1) {
    const { at, length, key } = hits[0]!;
    return words.every((w, i) => (i >= at && i < at + length) || CLASSIFIERS.has(w)) ? key : null;
  }
  if (hits.length) return null;
  const rest = words.length > 1 && CLASSIFIERS.has(words[0]!) ? words.slice(1).join(" ") : text;
  return whole(rest);
}

const NOT_A_NOUN: ReadonlySet<string> = new Set(
  "mấy gì nào số đó này kia lại nữa cũng đều thì là được bé có và một hai ba bốn năm sáu bảy tám chín mười".split(" "),
);

/** Câu nói tới một vật cụ thể mà từ điển không biết ("mấy con công?"): không được thay bằng quả táo. */
export function namesUnknownThing(text: string): boolean {
  const words = tokens(text);
  const covered = new Set(hitsIn(words).flatMap((h) => Array.from({ length: h.length }, (_, i) => h.at + i)));
  return words.some((w, i) => {
    if (!["con", "cái", "quả", "trái", "chiếc", "bông", "quyển", "cuốn"].includes(w)) return false;
    if (words[i - 1] === "kết" || words[i - 1] === "hiệu") return false;
    const next = words[i + 1];
    return !!next && !covered.has(i) && !covered.has(i + 1) && !NOT_A_NOUN.has(next) && !/^\d+$/.test(next);
  });
}

export function labelOf(key: PropKey): string {
  return LABEL.get(key) ?? key;
}
