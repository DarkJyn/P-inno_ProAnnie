/**
 * Từ vựng của Diorama: địa hình và hiệu ứng. Đây là NGUỒN DUY NHẤT mà prompt, hàm trạng thái (state.ts)
 * và engine 3D cùng đọc. Giai đoạn 1 chỉ có `coast` và 5 hiệu ứng của ví dụ "vì sao trời mưa".
 */
export const DIORAMA_PLACES = ["coast"] as const;
export type DioramaPlace = (typeof DIORAMA_PLACES)[number];

/** Địa hình dùng khi model cho khóa lạ (giai đoạn 2 đổi thành "meadow"). */
export const DEFAULT_PLACE: DioramaPlace = "coast";

/** Cùng nhóm thì hiệu ứng xuất hiện sau thay hiệu ứng trước (không cộng dồn). */
export type FxGroup = "sky" | "cloud" | "precip";

export interface FxDef {
  group: FxGroup | null;
  /** Địa hình chạy được hiệu ứng này. */
  places: readonly DioramaPlace[];
  /** Hiệu ứng phải có sẵn; thiếu (và không có hiệu ứng nào cùng nhóm với nó) thì tự thêm vào `settled`. */
  needs?: string;
  /** Mô tả tiếng Anh ngắn cho prompt. */
  hint: string;
}

export const PLACE_HINTS: Record<DioramaPlace, string> = {
  coast: "sea, sandy shore, meadow, mountains and a river (rain, water cycle, wind, rivers)",
};

export const DIORAMA_FX: Record<string, FxDef> = {
  sun_shine: { group: "sky", places: ["coast"], hint: "the Sun shines and warms the water" },
  evaporate: { group: null, places: ["coast"], hint: "water vapour rises from the water into the sky" },
  cloud_form: { group: "cloud", places: ["coast"], hint: "a white cloud puffs up in the sky" },
  cloud_dark: { group: "cloud", places: ["coast"], hint: "the cloud grows heavy and grey" },
  rain: { group: "precip", places: ["coast"], needs: "cloud_form", hint: "rain falls from the cloud" },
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
  /** Hiệu ứng tạo ra vật này; vật chỉ có mặt khi hiệu ứng đó (hoặc hiệu ứng cùng nhóm) đang có trong cảnh. */
  fx?: string;
  /** Mô tả tiếng Anh ngắn cho prompt. */
  hint: string;
}

/** Thứ tự ở đây cũng là thứ tự ưu tiên khi chọn vật gây nhiễu cho câu đố. */
export const DIORAMA_TARGETS: Record<string, TargetDef> = {
  sun: { places: ["coast"], label: "Mặt Trời", picture: "sun", fx: "sun_shine", hint: "the Sun" },
  sea: { places: ["coast"], label: "Biển", picture: "sea", hint: "the sea" },
  steam: { places: ["coast"], label: "Hơi nước", picture: "steam", fx: "evaporate", hint: "the water vapour rising" },
  cloud: { places: ["coast"], label: "Đám mây", picture: "cloud", fx: "cloud_form", hint: "the cloud" },
  rain: { places: ["coast"], label: "Mưa", picture: "rain", fx: "rain", hint: "the falling rain" },
  river: { places: ["coast"], label: "Dòng sông", picture: "river", hint: "the river" },
  mountain: { places: ["coast"], label: "Ngọn núi", picture: "mountain", hint: "the mountains" },
  tree: { places: ["coast"], label: "Cái cây", picture: "tree", hint: "a tree" },
  house: { places: ["coast"], label: "Ngôi nhà", picture: "house", hint: "the little house" },
  boat: { places: ["coast"], label: "Con thuyền", picture: "boat", hint: "the sailboat" },
};

/** Khóa vật chạm được ở địa hình này, hoặc null nếu model cho khóa lạ. */
export function resolveTarget(raw: unknown, place: DioramaPlace): string | null {
  const key = norm(raw);
  const def = Object.hasOwn(DIORAMA_TARGETS, key) ? DIORAMA_TARGETS[key] : undefined;
  return def && def.places.includes(place) ? key : null;
}
