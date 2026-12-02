/**
 * Hàm thuần: (địa hình, các bước, bước đang diễn) → mô tả cảnh. Không đụng React hay three.js
 * nên test được ở Node; component và engine 3D chỉ việc vẽ theo mô tả này.
 */
import { isKnownPicture, normalizePictureKey } from "../pictures";
import { DIORAMA_FX, resolveFx, resolvePlace, type DioramaPlace } from "./vocab";

export interface DioramaStepInput {
  label?: unknown;
  picture?: unknown;
  fx?: unknown;
}

export interface SceneState {
  place: DioramaPlace;
  /** Bước đang diễn, tính từ 1; 0 = chưa có bước nào. */
  step: number;
  /** Hiệu ứng của bước đang diễn (chuyển động mạnh). */
  active: string[];
  /** Kết quả còn lại của các bước trước (tĩnh nhẹ), theo thứ tự xuất hiện. */
  settled: string[];
  /** Khóa Picture hiện thành "tấm đứng" khi bước đang diễn không có hiệu ứng nào chạy được. */
  standee: string | null;
}

const groupOf = (fx: string) => DIORAMA_FX[fx]?.group ?? null;

export function sceneAt(place: unknown, steps: readonly DioramaStepInput[] | undefined, n: number): SceneState {
  const p = resolvePlace(place);
  const list = Array.isArray(steps) ? steps : [];
  const step = Math.max(0, Math.min(list.length, Number.isFinite(n) ? Math.floor(n) : 0));
  const fxOf = (i: number) => resolveFx((list[i] as DioramaStepInput | null | undefined)?.fx, p);

  const active = step >= 1 ? fxOf(step - 1) : [];
  // Dòng thời gian các hiệu ứng trước bước đang diễn; duyệt ngược để hiệu ứng mới nhất của mỗi nhóm thắng.
  const before: string[] = [];
  for (let i = 0; i < step - 1; i++) before.push(...fxOf(i));
  const takenGroups = new Set(active.map(groupOf).filter((g) => g !== null));
  const kept: string[] = [];
  for (let i = before.length - 1; i >= 0; i--) {
    const fx = before[i]!;
    const g = groupOf(fx);
    if (active.includes(fx) || kept.includes(fx) || (g !== null && takenGroups.has(g))) continue;
    if (g !== null) takenGroups.add(g);
    kept.unshift(fx);
  }

  const settled = kept;
  for (const fx of [...active, ...kept]) {
    const need = DIORAMA_FX[fx]?.needs;
    if (!need) continue;
    const g = groupOf(need);
    const present = [...active, ...settled].some((x) => x === need || (g !== null && groupOf(x) === g));
    if (!present) settled.unshift(need);
  }

  const picture = step >= 1 ? (list[step - 1] as DioramaStepInput | null | undefined)?.picture : undefined;
  const standee = step >= 1 && active.length === 0 && isKnownPicture(picture) ? normalizePictureKey(picture) : null;
  return { place: p, step, active, settled, standee };
}
