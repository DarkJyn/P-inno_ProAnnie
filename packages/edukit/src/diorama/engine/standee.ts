/**
 * "Tấm đứng": một khóa Picture hiện thành tấm đất sét dày trong sa bàn. Dùng cho bước không có hiệu ứng 3D
 * (vòng đời con vật…), cho hiệu ứng diễn bằng hình của bước (bơi / nổi / chìm ở ao) và cho các vật phụ (`things`).
 * Mặt trước là đúng tranh SVG của thư viện Picture, vẽ lên texture.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { EMOJI_FONT, PictureGlyph, resolvePicture } from "../../pictures";
import type { StandeeMode } from "../vocab";
import type { PlaceAnchors } from "./place";
import { approach, clay, mesh, pop, smooth } from "./materials";

const SIZE = 1.5;
const PX = 256;
/** Thời gian chìm từ mặt nước xuống đáy (giây). */
const SINK_S = 2.6;

/** Tranh của khóa Picture dưới dạng chuỗi SVG độc lập (null nếu là emoji hoặc không dựng được). */
function pictureSvg(picture: string): string | null {
  const src = resolvePicture(picture);
  if (!src || !src.startsWith("svg:")) return null;
  const html = renderToStaticMarkup(createElement(PictureGlyph, { name: picture, size: PX }));
  const found = /<svg[\s\S]*<\/svg>/.exec(html);
  if (!found) return null;
  // ảnh SVG độc lập cần xmlns và kích thước tường minh ở thẻ gốc
  return found[0].replace(/^<svg([^>]*)>/, (_m, attrs: string) => {
    const rest = attrs.replace(/\s(?:width|height|xmlns)="[^"]*"/g, "");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${PX}" height="${PX}"${rest}>`;
  });
}

function faceTexture(picture: string, onReady: () => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = PX;
  const g = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (!g) return tex;
  const svg = pictureSvg(picture);
  if (svg) {
    const img = new Image();
    img.onload = () => {
      g.drawImage(img, 0, 0, PX, PX);
      tex.needsUpdate = true;
      onReady();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } else {
    const src = resolvePicture(picture);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `168px ${EMOJI_FONT}`;
    g.fillText(src && !src.startsWith("svg:") ? src : "✨", PX / 2, PX * 0.55);
  }
  return tex;
}

export interface Standee {
  object: THREE.Object3D;
  show(picture: string | null, mode?: StandeeMode): void;
  update(t: number, dt: number): void;
}

/**
 * @param home chỗ đứng trên mặt đất (chế độ "stand")
 * @param size tỉ lệ so với tấm của bước (vật phụ nhỏ hơn)
 * @param onReady gọi khi tranh nạp xong (engine vẽ lại khung hình tĩnh)
 */
export function createStandee(a: PlaceAnchors, home: THREE.Vector3, size: number, onReady: () => void): Standee {
  const object = new THREE.Group();
  object.position.copy(home);
  object.visible = false;
  const card = mesh(new THREE.BoxGeometry(SIZE, SIZE, 0.14), clay(0xffffff), object);
  card.position.y = SIZE / 2 + 0.06;
  const faceMat = new THREE.MeshBasicMaterial({ transparent: true });
  const face = mesh(new THREE.PlaneGeometry(SIZE * 0.88, SIZE * 0.88), faceMat, object, false);
  face.position.set(0, SIZE / 2 + 0.06, 0.075);
  const foot = mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.08, 24), clay(0xffe08a), object);
  foot.position.y = 0.04;

  const water = a.water ?? home;
  const floor = a.floor ?? home;
  const [spreadX] = a.waterSpread ?? [2, 2];
  let current: string | null = null;
  let mode: StandeeMode = "stand";
  let k = 0;
  let since = 0;
  const target = new THREE.Vector3();
  return {
    object,
    show(picture, next = "stand") {
      if (picture === current && next === mode) return;
      const changed = picture !== current;
      current = picture;
      mode = next;
      since = 0;
      if (picture && changed) {
        faceMat.map?.dispose();
        faceMat.map = faceTexture(picture, onReady);
        faceMat.needsUpdate = true;
        k = 0; // nảy lên lại cho mỗi tấm mới
      }
    },
    update(t, dt) {
      since += dt;
      k = approach(k, current ? 1 : 0, dt, current ? 5 : 8);
      object.visible = k > 0.01;
      // dưới nước / trên mặt nước thì không cần đế
      foot.visible = mode === "stand";
      let s = size;
      if (mode === "stand") target.copy(home);
      else {
        s = size * 0.62;
        const mid = (water.y + floor.y) / 2 - SIZE * s * 0.5;
        if (mode === "float") target.set(water.x, water.y - SIZE * s * 0.35 + Math.sin(t * 1.6) * 0.05, water.z + 0.6);
        else if (mode === "swim") target.set(water.x + Math.sin(t * 0.7) * spreadX * 0.42, mid + Math.sin(t * 1.9) * 0.1, water.z + 0.9);
        else {
          const u = smooth(since / SINK_S);
          target.set(water.x + Math.sin(since * 3) * 0.12 * (1 - u), water.y - SIZE * s * 0.4 + (floor.y - (water.y - SIZE * s * 0.4)) * u, water.z + 0.7);
        }
      }
      // tấm mới (k còn nhỏ) xuất hiện ngay tại chỗ; sau đó di chuyển mượt
      if (k < 0.2 || dt === 0) object.position.copy(target);
      else object.position.lerp(target, 1 - Math.exp(-6 * dt));
      const sc = pop(k) * s;
      object.scale.set(sc, sc, sc);
      object.rotation.z = mode === "float" ? Math.sin(t * 1.6) * 0.09 : Math.sin(t * 1.6) * 0.03;
    },
  };
}
