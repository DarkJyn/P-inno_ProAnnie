/**
 * Đồ vật trên bàn: makeProp(khóa tranh EduKit) → món đồ chơi 3D đứng trên y = 0, mặt hướng +z, MỘT lệnh vẽ.
 * - 86 khóa nặn tay (creatures / garden / things); khóa còn lại dựng từ tranh SVG thành mô hình giấy nhiều lớp (paper.ts).
 * - Hình học và vật liệu dùng chung theo khóa: 20 quả táo chỉ có một bộ đỉnh trên GPU.
 * - disposeTree() của bộ cảnh gọi dispose lên hình học chung vẫn an toàn: three tự nạp lại khi vật được vẽ lần sau.
 *   Rời hẳn bàn học thì gọi disposeProps().
 */
import * as THREE from "three";
import type { DeskProp } from "../set";
import { PAPER_BOX } from "../paperBox.generated";
import { CREATURES } from "./creatures";
import { GARDEN } from "./garden";
import { disposeMaterials, paperMaterial, toyMaterial } from "./material";
import { NATURAL, PAPER_SIZE, PAPER_SIZES } from "./natural";
import { withDetail } from "./shapes";
import { THINGS } from "./things";
import { Toy } from "./toy";
import type { Sculptor } from "./types";

export interface PropOptions {
  /** Cạnh dài nhất (ngang hoặc cao), đơn vị thế giới. Bỏ trống = cỡ tự nhiên. */
  size?: number;
  /** 1 = đầy đủ (khoảng 4k tam giác, nặng nhất 5k); 0.5 = bản nhẹ cho cảnh nhiều vật; 2 = bản mịn khi vật đứng một mình thật to. */
  detail?: 0.5 | 1 | 2;
}

const SCULPTORS: Record<string, Sculptor> = { ...CREATURES, ...GARDEN, ...THINGS };
/** Khóa lạ (không nên xảy ra sau compileStage) vẫn ra một món đồ thật. */
const FALLBACK = "gift";

const cache = new Map<string, THREE.BufferGeometry>();

type PaperModule = typeof import("./paper");
type PaperArt = typeof import("../paperArt.generated");
let paper: { build: PaperModule["buildPaper"]; art: PaperArt["PAPER_ART"] } | null = null;
let loading: Promise<void> | null = null;

/** Nạp tranh giấy (file riêng, chỉ tải khi bàn học mở). Gọi trước khi dựng cảnh nếu muốn vật giấy có ngay từ khung hình đầu. */
export function propsReady(): Promise<void> {
  loading ??= Promise.all([import("./paper"), import("../paperArt.generated")]).then(
    ([m, a]) => {
      paper = { build: m.buildPaper, art: a.PAPER_ART };
    },
    (err: unknown) => {
      loading = null; // mạng chập chờn: lần sau thử lại
      throw err;
    },
  );
  return loading;
}

export const isSculpted = (key: string): boolean => Object.hasOwn(SCULPTORS, key);
export const propKeys = (): string[] => [...Object.keys(SCULPTORS), ...Object.keys(PAPER_BOX)];

const resolve = (key: string): string => (isSculpted(key) || Object.hasOwn(PAPER_BOX, key) ? key : FALLBACK);

function sculpted(key: string, detail: number): THREE.BufferGeometry {
  const id = `${key}@${detail}`;
  let g = cache.get(id);
  if (!g) {
    const n = NATURAL[key];
    const sculpt = (fine: number) =>
      withDetail(fine, () => {
        const toy = new Toy(detail);
        SCULPTORS[key]!(toy);
        return toy;
      });
    let toy = sculpt(detail);
    // Món nhiều hình phụ (ô tô, hoa hướng dương): chia đốt thưa hơn đúng mức vượt ngân sách.
    const over = toy.triangles() / (toy.room * detail);
    if (over > 1) {
      toy.discard();
      toy = sculpt(detail * Math.max(0.6, 0.97 / over));
    }
    g = toy.build(n?.size ?? 1.2, n?.yaw ?? 0);
    cache.set(id, g);
  }
  return g;
}

const paperSize = (key: string) => PAPER_SIZES[key] ?? PAPER_SIZE;

function papered(key: string, detail: number): THREE.BufferGeometry | null {
  const id = `${key}@${detail < 1 ? 0.5 : 1}`;
  let g = cache.get(id) ?? null;
  if (!g && paper) {
    g = paper.build(paper.art[key]!, paperSize(key), detail < 1);
    cache.set(id, g);
  }
  return g;
}

function toyMesh(g: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function assemble(key: string, opts: PropOptions): DeskProp {
  const group = new THREE.Group();
  group.name = `prop:${key}`;
  const size = new THREE.Vector3();
  const body = new THREE.Group();
  group.add(body);

  if (isSculpted(key)) {
    const g = sculpted(key, opts.detail ?? 1);
    g.boundingBox!.getSize(size);
    body.add(toyMesh(g, toyMaterial()));
  } else {
    const [w, h, d] = PAPER_BOX[key]!;
    size.set(w, h, d).multiplyScalar(paperSize(key));
    const detail = opts.detail ?? 1;
    const now = papered(key, detail);
    if (now) body.add(toyMesh(now, paperMaterial()));
    else {
      // Giữ chỗ vô hình đúng kích thước để máy quay và vùng chạm tính được ngay.
      const hold = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z).translate(0, size.y / 2, 0));
      hold.visible = false;
      body.add(hold);
      propsReady().then(
        () => {
          body.remove(hold);
          hold.geometry.dispose();
          (hold.material as THREE.Material).dispose();
          body.add(toyMesh(papered(key, detail)!, paperMaterial()));
        },
        () => undefined, // không tải được: chỗ trống, Annie vẫn kể bằng lời
      );
    }
  }
  if (opts.size) {
    const s = opts.size / Math.max(size.x, size.y);
    body.scale.setScalar(s);
    size.multiplyScalar(s);
  }
  return { group, size };
}

export function makeProp(key: string, opts: PropOptions = {}): DeskProp {
  return assemble(resolve(key), opts);
}

/** Nhiều bản rời nhau (mỗi bản tự nhảy, tự lắc được) dùng chung hình học; đông thì tự chuyển sang bản nhẹ. */
export function makeProps(key: string, count: number, opts: PropOptions = {}): DeskProp[] {
  const detail = opts.detail ?? (count > 6 ? 0.5 : 1);
  return Array.from({ length: count }, () => makeProp(key, { ...opts, detail }));
}

/** Hình học + vật liệu để tự dựng InstancedMesh (một lệnh vẽ cho cả đám). null nếu là vật giấy chưa nạp xong. */
export function propParts(key: string, opts: PropOptions = {}): { geometry: THREE.BufferGeometry; material: THREE.Material; scale: number } | null {
  const k = resolve(key);
  const geometry = isSculpted(k) ? sculpted(k, opts.detail ?? 1) : papered(k, opts.detail ?? 1);
  if (!geometry) return null;
  const s = geometry.boundingBox!.getSize(new THREE.Vector3());
  return { geometry, material: isSculpted(k) ? toyMaterial() : paperMaterial(), scale: opts.size ? opts.size / Math.max(s.x, s.y) : 1 };
}

/** Dựng sẵn hình học (đất nặn 10–200 ms một món, giấy vài ms) lúc rảnh, để đổi cảnh không khựng. */
export function warmProps(keys: readonly string[]): void {
  for (const k of keys) propParts(k);
}

export function disposeProps(): void {
  cache.forEach((g) => g.dispose());
  cache.clear();
  disposeMaterials();
}

// Bàn học đã mở là sẽ cần tranh giấy: tải ngay ở nền.
void propsReady().catch(() => undefined);
