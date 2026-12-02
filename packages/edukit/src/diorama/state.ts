/**
 * Hàm thuần: (địa hình, các bước, bước đang diễn) → mô tả cảnh. Không đụng React hay three.js
 * nên test được ở Node; component và engine 3D chỉ việc vẽ theo mô tả này.
 */
import { isKnownPicture, normalizePictureKey } from "../pictures";
import { DIORAMA_FX, DIORAMA_TARGETS, resolveFx, resolvePlace, resolveTarget, type DioramaPlace } from "./vocab";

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

/** Số vật tối đa được đánh dấu "chạm được" cho một câu đố (đáp án + vật gây nhiễu). */
export const MAX_QUIZ_OPTIONS = 4;

/** Vật này có đang hiện diện trong cảnh không? (vật gắn với hiệu ứng chỉ có khi hiệu ứng đó, hoặc hiệu ứng cùng nhóm, đang có) */
function present(target: string, s: SceneState): boolean {
  const def = DIORAMA_TARGETS[target];
  if (!def || !def.places.includes(s.place)) return false;
  if (!def.fx) return true;
  const g = groupOf(def.fx);
  return [...s.active, ...s.settled].some((fx) => fx === def.fx || (g !== null && groupOf(fx) === g));
}

/**
 * Các vật bé có thể chạm để trả lời câu đố ở trạng thái cảnh `s`: đáp án + tối đa 3 vật khác đang có mặt,
 * theo thứ tự cố định của DIORAMA_TARGETS. Rỗng nếu đáp án là khóa lạ hoặc chưa xuất hiện trong cảnh
 * (chưa hỏi được: bé không thể chạm vào đám mây khi chưa có mây).
 */
export function quizOptions(s: SceneState, answer: unknown): string[] {
  const key = resolveTarget(answer, s.place);
  if (!key || !present(key, s)) return [];
  const others = Object.keys(DIORAMA_TARGETS)
    .filter((t) => t !== key && present(t, s))
    .slice(0, MAX_QUIZ_OPTIONS - 1);
  return Object.keys(DIORAMA_TARGETS).filter((t) => t === key || others.includes(t));
}
