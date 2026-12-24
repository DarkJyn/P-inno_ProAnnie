/**
 * Hàm thuần: (địa hình, các nhịp, nhịp đang diễn) → tâm trạng của tiểu cảnh. Không three, test được ở Node.
 * Dạy đúng thứ tự: nắng → nước bay lên → mây tụ → mây nặng, sẫm, chìm xuống một chút → RỒI mới mưa → nước chảy về.
 * `after` là số giây chờ, nhờ vậy trong một nhịp mỗi lúc chỉ một thứ chuyển động.
 */
import type { Beat } from "@proannie/edukit/stage";
import { sceneAt } from "../../../../../../packages/edukit/src/diorama/state";
import type { DioramaPlace } from "../../../../../../packages/edukit/src/diorama/vocab";

export type { DioramaPlace };

export interface Mood {
  /** Mặt trời có mặt 0..1, chỗ trên vòng trời (độ, 180 = chân trời trái), độ rực. */
  sun: number;
  sunDeg: number;
  shine: number;
  moon: number;
  moonDeg: number;
  night: number;
  warm: number;
  cloud: number;
  cloudX: number;
  dark: number;
  rain: number;
  snow: number;
  /** Tuyết đọng trên đất và cây. */
  cover: number;
  vapor: number;
  bolt: number;
  bow: number;
  wind: number;
  flow: number;
  /** 0 hạt, 1 mầm, 2 cây, 3 hoa, 4 quả, 5 lá rụng; -1 chưa gieo. */
  plant: number;
  /** Nắng xuyên giọt nước tách bảy màu. */
  prism: number;
  spin: number;
  orbit: number;
  lunar: number;
}
export type MoodKey = keyof Mood;

/** Con vật hoặc đồ vật diễn ở ao. */
export interface Actor {
  /** spawn: trứng ếch; legs: nòng nọc mọc chân; froglet: ếch con còn đuôi. */
  kind: "spawn" | "tadpole" | "legs" | "froglet" | "frog" | "prop";
  prop: string;
  mode: "stand" | "swim" | "float" | "sink";
}

export interface Scene {
  mood: Mood;
  after: Partial<Record<MoodKey, number>>;
  /** Vật Annie nhìn và chỉ. */
  focus: string;
  umbrella: boolean;
  actor: Actor | null;
}

const PLANT_STAGE: Record<string, number> = { seed: 0, sprout: 1, grow: 2, bloom: 3, fruit: 4, leaves_fall: 5 };

const FOCUS: Record<string, string> = {
  sun_shine: "sun", day: "sun", sunset: "sun", night: "moon", evaporate: "steam", cloud_form: "cloud", cloud_dark: "cloud", rain: "rain", snow: "snow",
  lightning: "cloud", rainbow: "rainbow", wind: "tree", river_flow: "river", seed: "seed", sprout: "root", grow: "plant", bloom: "flower", fruit: "fruit",
  leaves_fall: "plant", earth_spin: "earth", earth_orbit: "earth", moon_orbit: "moon", swim: "actor", float: "actor", sink: "actor",
};

/** Mặt trời của nhịp `day` thứ mấy trong chuỗi ngày liền nhau: sáng thấp bên trái, trưa ở đỉnh. */
function dayDeg(beats: readonly Beat[], at: number): number {
  const is = (i: number) => !!beats[i]?.fx?.includes("day");
  let from = at;
  let to = at;
  while (is(from - 1)) from--;
  while (is(to + 1)) to++;
  return to === from ? 112 : 150 - (58 * (at - from)) / (to - from);
}

/** Con ếch lớn dần: cùng khóa hình lặp lại thì mỗi lần là một giai đoạn sau. */
function actorOf(beats: readonly Beat[], at: number, mode: Actor["mode"]): Actor | null {
  const prop = beats[at]?.prop;
  if (!prop) return null;
  if (prop === "egg") return { kind: "spawn", prop, mode: "stand" };
  if (prop === "tadpole") return { kind: beats[at - 1]?.prop === "tadpole" ? "legs" : "tadpole", prop, mode: "swim" };
  if (prop === "frog") return { kind: beats[at + 1]?.prop === "frog" ? "froglet" : "frog", prop, mode: mode === "swim" ? "swim" : "stand" };
  return { kind: "prop", prop, mode: prop === "fish" && mode === "stand" ? "swim" : mode };
}

export function moodAt(place: DioramaPlace, beats: readonly Beat[], n: number): Scene {
  const s = sceneAt(place, beats.map((b) => ({ fx: b.fx, picture: b.prop })), n);
  const now = new Set(s.active);
  const was = new Set(s.settled);
  const any = (k: string) => now.has(k) || was.has(k);
  const level = (k: string, active: number, settled: number) => (now.has(k) ? active : was.has(k) ? settled : 0);
  const after: Scene["after"] = {};
  const space = place === "space";

  const night = any("night");
  const sunset = any("sunset");
  const day = any("day");
  // nhịp sau là mưa: mây sẫm dần ngay từ bây giờ, để Annie vừa nói "nước rơi xuống" là có mưa
  const brewing = !now.has("rain") && !was.has("rain") && !!beats[s.step]?.fx?.includes("rain") && !beats[s.step]?.fx?.includes("sun_shine");
  // hơi nước bay lên là nhờ nắng: chưa ai nhắc mặt trời thì vẫn phải có nắng
  const sunny = space || any("sun_shine") || day || sunset || (any("evaporate") && !night);
  // hơi đã bay lên thì trên cao nhú sẵn một cụm mây con: Annie nói tới "thành mây" là có mây ngay
  const budding = now.has("evaporate") && beats.slice(s.step).some((b) => b.fx?.includes("cloud_form"));
  const cloudy = any("cloud_form") || any("cloud_dark") || any("rain") || any("snow") || any("lightning");
  const heavy = any("cloud_dark") || now.has("rain") || now.has("lightning");
  const wet = now.has("rain");
  const prism = wet && now.has("sun_shine") ? 1 : 0;

  let dayAt = s.step - 1;
  while (dayAt >= 0 && !beats[dayAt]?.fx?.includes("day")) dayAt--;
  const sunDeg = sunset ? 24 : day ? dayDeg(beats, dayAt) : 133;

  let plant = place === "garden" ? -1 : 0;
  if (place === "garden") {
    const fx = [...s.active, ...s.settled].find((k) => k in PLANT_STAGE);
    plant = fx ? PLANT_STAGE[fx]! : beats.some((b) => b.fx?.some((k) => k in PLANT_STAGE)) ? 0 : 2;
  }

  const mood: Mood = {
    sun: sunny ? 1 : 0,
    sunDeg,
    shine: !sunny ? 0 : now.has("sun_shine") || now.has("day") ? 1 : now.has("evaporate") ? 0.8 : heavy ? 0.2 : 0.5,
    moon: space || night ? 1 : 0,
    moonDeg: night ? 118 : 176,
    night: space || night ? 1 : 0,
    warm: sunset ? 1 : day && sunDeg > 140 ? 0.22 : 0,
    cloud: cloudy ? (heavy ? 1.12 : any("snow") ? 1 : now.has("cloud_form") ? 1 : 0.86) : budding ? 0.34 : 0,
    cloudX: place === "coast" ? (heavy || any("snow") ? 1.3 : 0.3) : any("rainbow") ? 1.9 : 0.7,
    dark: prism ? 0.45 : now.has("rainbow") ? 0 : heavy ? (now.has("cloud_dark") || wet || now.has("lightning") ? 1 : 0.6) : was.has("rain") ? 0.12 : brewing && cloudy ? 0.62 : 0,
    // mưa xong là tạnh hẳn: vài giọt rơi lạc sang nhịp sau chỉ làm rối mắt
    rain: prism ? 0.35 : wet ? 1 : 0,
    snow: level("snow", 1, 0.3),
    cover: any("snow") ? 1 : 0,
    vapor: level("evaporate", 1, now.has("cloud_form") && !heavy ? 0.8 : 0),
    bolt: now.has("lightning") ? 1 : 0,
    bow: any("rainbow") ? 1 : 0,
    wind: now.has("wind") ? 1 : now.has("lightning") ? 0.35 : 0,
    flow: now.has("river_flow") ? 1 : wet ? 0.75 : 0.2,
    plant,
    prism,
    spin: now.has("earth_spin") ? 1 : 0.18,
    orbit: now.has("earth_orbit") ? 1 : 0,
    lunar: now.has("moon_orbit") ? 1 : 0,
  };

  // mưa đến cùng lúc với lời: mây đã sẫm từ nhịp trước, chỉ chờ nửa giây cho mây chìm xuống
  if (now.has("rain")) after.rain = prism ? 0 : 0.35;
  if (brewing && cloudy) after.dark = 1.3;
  if (now.has("snow")) {
    after.snow = 1.2;
    after.cover = 2.6;
  }
  if (now.has("rain")) after.flow = 2;
  if (budding) after.cloud = 2.4;
  if (now.has("evaporate") && now.has("sun_shine")) after.vapor = 1.1;
  if (now.has("lightning")) after.bolt = 1.4;
  if (now.has("rainbow")) after.bow = 0.9;
  if (now.has("night")) after.moon = after.moonDeg = 0.9;
  if (prism) after.prism = 0.8;

  const lead = [...s.active].reverse().find((k) => FOCUS[k]);
  const sweet = s.standeeMode;
  const actor = place === "pond" ? actorOf(beats, s.step - 1, sweet) : null;
  const focus = prism ? "prism" : actor ? "actor" : now.has("cloud_form") ? "cloud" : lead ? FOCUS[lead]! : space ? "earth" : "sun";
  return { mood, after, focus, umbrella: wet && !prism, actor };
}

/** Lỡ mất vài nhịp vì cảnh còn đang dựng: diễn bù từng nhịp, mỗi nhịp chừng này giây. */
export const CATCH_UP_S = 1.05;

/** Phải diễn nhịp cuối bao lâu rồi mới được hỏi: mưa phải rơi trước mắt bé ít nhất hai giây. */
export const askAfter = (scene: Pick<Scene, "after" | "mood">): number => (scene.mood.rain > 0 ? (scene.after.rain ?? 0) + 2.4 : 0.6);

/** Annie tự kể: mỗi nhịp dừng bao lâu (giây). */
export const BEAT_S = 5.2;
