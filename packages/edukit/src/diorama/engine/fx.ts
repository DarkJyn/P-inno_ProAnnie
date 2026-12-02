/**
 * Bảng hiệu ứng của engine. Khóa phải khớp với DIORAMA_FX (vocab.ts), trừ các hiệu ứng diễn bằng tấm đứng
 * của bước (swim / float / sink: do standee.ts lo). Có test kiểm sự khớp này.
 */
import type { FxCtx, FxInstance, Place } from "./place";
import { PLANT_FX } from "./plant";
import { day, defaultEnv, night, sunShine, sunset } from "./sky";
import { cloudDark, cloudForm, evaporate, rain } from "./weather";
import { lightning, passive, rainbow, snow, wind } from "./weather2";

export function makeFxContext(place: Place): FxCtx {
  return { a: place.anchors, env: defaultEnv(), place };
}

export const FX_FACTORIES: Record<string, (ctx: FxCtx) => FxInstance> = {
  sun_shine: sunShine,
  day,
  sunset,
  night,
  evaporate: (c) => evaporate(c.a),
  cloud_form: (c) => cloudForm(c.a),
  cloud_dark: (c) => cloudDark(c.a),
  rain: (c) => rain(c.a),
  snow,
  lightning,
  rainbow,
  wind,
  // địa hình tự diễn theo mức của các hiệu ứng này (xem Place.update)
  river_flow: passive((c) => c.a.ground),
  earth_spin: passive((c) => c.place.targets.earth?.pos ?? c.a.sun),
  earth_orbit: passive((c) => c.a.sun),
  moon_orbit: passive((c) => c.place.targets.earth?.pos ?? c.a.sun),
  ...PLANT_FX,
};
