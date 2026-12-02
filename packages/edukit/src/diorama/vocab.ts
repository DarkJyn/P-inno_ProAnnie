/**
 * Từ vựng của Diorama: địa hình, hiệu ứng và vật chạm được. Đây là NGUỒN DUY NHẤT mà prompt,
 * hàm trạng thái (state.ts) và engine 3D cùng đọc.
 */
export const DIORAMA_PLACES = ["coast", "meadow", "garden", "pond", "space"] as const;
export type DioramaPlace = (typeof DIORAMA_PLACES)[number];

/** Địa hình dùng khi model cho khóa lạ. */
export const DEFAULT_PLACE: DioramaPlace = "meadow";

/** Cùng nhóm thì hiệu ứng xuất hiện sau thay hiệu ứng trước (không cộng dồn). */
export type FxGroup = "sky" | "cloud" | "precip" | "plant" | "body";

/** Cách tấm đứng của bước chuyển động khi hiệu ứng dùng hình của bước. */
export type StandeeMode = "stand" | "swim" | "float" | "sink";

export interface FxDef {
  group: FxGroup | null;
  /** Địa hình chạy được hiệu ứng này. */
  places: readonly DioramaPlace[];
  /** Hiệu ứng phải có sẵn; thiếu (và không có hiệu ứng nào cùng nhóm với nó) thì tự thêm vào `settled`. */
  needs?: string;
  /** Hiệu ứng diễn bằng chính hình (`picture`) của bước: tấm đứng bơi / nổi / chìm. */
  standee?: StandeeMode;
  /** Khóa Picture cho thẻ bước khi chương trình chỉ ghi khóa hiệu ứng. */
  picture: string;
  /** Nhãn tiếng Việt mặc định của bước (khi không có nhãn từ kế hoạch). */
  label: string;
  /** Mô tả tiếng Anh ngắn cho prompt. */
  hint: string;
}

export const PLACE_HINTS: Record<DioramaPlace, string> = {
  coast: "sea, sandy shore, meadow, mountains and a river (rain, water cycle, wind, rivers)",
  meadow: "grassy hills with trees and flowers under a big sky (weather, rainbow, snow, wind, day and night)",
  garden: "a garden bed cut open so you can see under the soil (a seed sprouting, roots, a plant growing, flowering, fruiting)",
  pond: "a pond cut open so you can see under the water (frog or fish life, floating and sinking)",
  space: "the Sun, the Earth and the Moon in space (day and night, the Earth spinning and going around the Sun, the Moon going around the Earth)",
};

const LAND = ["coast", "meadow", "garden", "pond"] as const;

export const DIORAMA_FX: Record<string, FxDef> = {
  // trời
  sun_shine: { group: "sky", places: LAND, picture: "sun", label: "Mặt Trời chiếu nắng", hint: "the Sun shines brightly and warms things" },
  day: { group: "sky", places: LAND, picture: "sun", label: "Ban ngày trời sáng", hint: "daytime, the Sun is high" },
  sunset: { group: "sky", places: LAND, picture: "sunrise", label: "Mặt Trời lặn", hint: "the Sun goes down, the sky turns orange" },
  night: { group: "sky", places: LAND, picture: "moon", label: "Đêm có trăng sao", hint: "night: the Moon and stars come out" },
  // nước và thời tiết
  evaporate: { group: null, places: ["coast", "pond"], picture: "steam", label: "Hơi nước bay lên", hint: "water vapour rises from the water into the sky" },
  cloud_form: { group: "cloud", places: LAND, picture: "cloud", label: "Mây hiện ra", hint: "a white cloud puffs up in the sky" },
  cloud_dark: { group: "cloud", places: LAND, picture: "cloud", label: "Mây đen nặng dần", hint: "the cloud grows heavy and grey" },
  rain: { group: "precip", places: LAND, needs: "cloud_form", picture: "rain", label: "Mưa rơi xuống", hint: "rain falls from the cloud" },
  snow: { group: "precip", places: LAND, needs: "cloud_form", picture: "snow", label: "Tuyết rơi", hint: "snow falls from the cloud" },
  lightning: { group: null, places: LAND, needs: "cloud_form", picture: "lightning", label: "Chớp lóe sáng", hint: "lightning flashes from the cloud" },
  rainbow: { group: null, places: LAND, picture: "rainbow", label: "Cầu vồng hiện ra", hint: "a rainbow appears" },
  wind: { group: null, places: LAND, picture: "wind", label: "Gió thổi mạnh", hint: "wind blows, trees sway" },
  river_flow: { group: null, places: ["coast"], picture: "sea", label: "Sông chảy ra biển", hint: "the river flows fast to the sea" },
  // cây (vườn)
  seed: { group: "plant", places: ["garden"], picture: "seed", label: "Hạt nằm trong đất", hint: "a seed lies in the soil" },
  sprout: { group: "plant", places: ["garden"], picture: "sprout", label: "Hạt nảy mầm", hint: "the seed sprouts: a root goes down, a shoot comes up" },
  grow: { group: "plant", places: ["garden"], picture: "plant", label: "Cây lớn lên", hint: "the plant grows tall with leaves" },
  bloom: { group: "plant", places: ["garden"], picture: "flower", label: "Cây nở hoa", hint: "the plant flowers" },
  fruit: { group: "plant", places: ["garden"], picture: "apple", label: "Cây kết quả", hint: "the plant bears fruit" },
  leaves_fall: { group: "plant", places: ["garden"], picture: "leaf", label: "Lá rụng xuống", hint: "the leaves fall off" },
  // không gian
  earth_spin: { group: null, places: ["space"], picture: "earth", label: "Trái Đất tự quay", hint: "the Earth spins: day on the side facing the Sun, night on the other" },
  earth_orbit: { group: null, places: ["space"], picture: "sun", label: "Trái Đất quanh Mặt Trời", hint: "the Earth travels around the Sun" },
  moon_orbit: { group: null, places: ["space"], picture: "moon", label: "Mặt Trăng quanh Trái Đất", hint: "the Moon travels around the Earth" },
  // ao: diễn bằng hình của chính bước đó
  swim: { group: "body", places: ["pond"], standee: "swim", picture: "fish", label: "Bơi dưới nước", hint: "this step's picture swims under the water" },
  float: { group: "body", places: ["pond"], standee: "float", picture: "leaf", label: "Nổi trên nước", hint: "this step's picture floats on the water" },
  sink: { group: "body", places: ["pond"], standee: "sink", picture: "stone", label: "Chìm xuống đáy", hint: "this step's picture sinks to the bottom" },
};

const norm = (raw: unknown): string =>
  typeof raw === "string"
    ? raw
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_")
    : "";

export function resolvePlace(raw: unknown): DioramaPlace {
  const key = norm(raw);
  return (DIORAMA_PLACES as readonly string[]).includes(key) ? (key as DioramaPlace) : DEFAULT_PLACE;
}

/** Chuẩn hóa danh sách hiệu ứng của một bước: bỏ khóa lạ, khóa không chạy ở địa hình này, khóa trùng. */
export function resolveFx(raw: unknown, place: DioramaPlace): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  const out: string[] = [];
  for (const item of list) {
    const key = norm(item);
    const def = Object.hasOwn(DIORAMA_FX, key) ? DIORAMA_FX[key] : undefined;
    if (def && def.places.includes(place) && !out.includes(key)) out.push(key);
  }
  return out;
}

/* ------------------------------ vật chạm được (câu đố trong cảnh) ------------------------------ */

export interface TargetDef {
  places: readonly DioramaPlace[];
  /** Tên tiếng Việt: gửi cho Annie ("[Bé chọn: Đám mây — đúng]") và làm nhãn cho trình đọc màn hình. */
  label: string;
  /** Khóa Picture cho thẻ hình ở bản 2D. */
  picture: string;
  /**
   * Vật chỉ có mặt khi một trong các hiệu ứng này đang có trong cảnh. Hiệu ứng không chạy được ở địa hình
   * đang xét thì không tính; nếu không còn hiệu ứng nào thì vật luôn có mặt (ví dụ Mặt Trời ở `space`).
   */
  when?: readonly string[];
  /** Mô tả tiếng Anh ngắn cho prompt. */
  hint: string;
}

const GROWN = ["sprout", "grow", "bloom", "fruit", "leaves_fall"] as const;

/** Thứ tự ở đây cũng là thứ tự ưu tiên khi chọn vật gây nhiễu cho câu đố. */
export const DIORAMA_TARGETS: Record<string, TargetDef> = {
  sun: { places: DIORAMA_PLACES, label: "Mặt Trời", picture: "sun", when: ["sun_shine", "day", "sunset"], hint: "the Sun" },
  sea: { places: ["coast"], label: "Biển", picture: "sea", hint: "the sea" },
  steam: { places: ["coast", "pond"], label: "Hơi nước", picture: "steam", when: ["evaporate"], hint: "the water vapour rising" },
  cloud: { places: LAND, label: "Đám mây", picture: "cloud", when: ["cloud_form", "cloud_dark"], hint: "the cloud" },
  rain: { places: LAND, label: "Mưa", picture: "rain", when: ["rain"], hint: "the falling rain" },
  snow: { places: LAND, label: "Tuyết", picture: "snow", when: ["snow"], hint: "the falling snow" },
  rainbow: { places: LAND, label: "Cầu vồng", picture: "rainbow", when: ["rainbow"], hint: "the rainbow" },
  moon: { places: DIORAMA_PLACES, label: "Mặt Trăng", picture: "moon", when: ["night"], hint: "the Moon" },
  earth: { places: ["space"], label: "Trái Đất", picture: "earth", hint: "the Earth" },
  seed: { places: ["garden"], label: "Hạt giống", picture: "seed", when: ["seed"], hint: "the seed in the soil" },
  root: { places: ["garden"], label: "Rễ cây", picture: "root", when: GROWN, hint: "the roots under the soil" },
  plant: { places: ["garden"], label: "Cây con", picture: "sprout", when: GROWN, hint: "the plant above the soil" },
  flower: { places: ["garden", "meadow"], label: "Bông hoa", picture: "flower", when: ["bloom"], hint: "the flower" },
  fruit: { places: ["garden"], label: "Quả", picture: "apple", when: ["fruit", "leaves_fall"], hint: "the fruit" },
  water: { places: ["pond"], label: "Mặt nước", picture: "water-drop", hint: "the pond water" },
  lily: { places: ["pond"], label: "Lá súng", picture: "leaf", hint: "the lily pad" },
  river: { places: ["coast"], label: "Dòng sông", picture: "river", hint: "the river" },
  mountain: { places: ["coast"], label: "Ngọn núi", picture: "mountain", hint: "the mountains" },
  tree: { places: ["coast", "meadow"], label: "Cái cây", picture: "tree", hint: "a tree" },
  house: { places: ["coast"], label: "Ngôi nhà", picture: "house", hint: "the little house" },
  boat: { places: ["coast"], label: "Con thuyền", picture: "boat", hint: "the sailboat" },
};

/** Khóa vật chạm được ở địa hình này, hoặc null nếu model cho khóa lạ. */
export function resolveTarget(raw: unknown, place: DioramaPlace): string | null {
  const key = norm(raw);
  const def = Object.hasOwn(DIORAMA_TARGETS, key) ? DIORAMA_TARGETS[key] : undefined;
  return def && def.places.includes(place) ? key : null;
}
