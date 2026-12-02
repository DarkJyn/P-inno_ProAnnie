/**
 * "Tấm đứng": một khóa Picture hiện thành tấm đất sét dày đứng trên mặt đất, dùng khi bước không có
 * hiệu ứng 3D nào chạy được. Giai đoạn 1 vẽ mặt trước bằng emoji (tranh SVG đầy đủ thuộc giai đoạn 2).
 */
import * as THREE from "three";
import { EMOJI_FONT, resolvePicture } from "../../pictures";
import type { PlaceAnchors } from "./coast";
import { approach, clay, mesh, pop } from "./materials";

const SIZE = 1.5;

function faceTexture(picture: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    const src = resolvePicture(picture);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `168px ${EMOJI_FONT}`;
    g.fillText(src && !src.startsWith("svg:") ? src : "✨", 128, 140);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStandee(a: PlaceAnchors): {
  object: THREE.Object3D;
  show(picture: string | null): void;
  update(t: number, dt: number): void;
} {
  const object = new THREE.Group();
  object.position.copy(a.center);
  object.visible = false;
  const card = mesh(new THREE.BoxGeometry(SIZE, SIZE, 0.16), clay(0xffffff), object);
  card.position.y = SIZE / 2 + 0.06;
  const faceMat = new THREE.MeshBasicMaterial({ transparent: true });
  const face = mesh(new THREE.PlaneGeometry(SIZE * 0.84, SIZE * 0.84), faceMat, object, false);
  face.position.set(0, SIZE / 2 + 0.06, 0.085);
  mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.08, 24), clay(0xffe08a), object).position.y = 0.04;

  let current: string | null = null;
  let k = 0;
  return {
    object,
    show(picture) {
      if (picture === current) return;
      current = picture;
      if (picture) {
        faceMat.map?.dispose();
        faceMat.map = faceTexture(picture);
        faceMat.needsUpdate = true;
        k = 0; // nảy lên lại cho mỗi tấm mới
      }
    },
    update(t, dt) {
      k = approach(k, current ? 1 : 0, dt, current ? 5 : 8);
      object.visible = k > 0.01;
      const s = pop(k);
      object.scale.set(s, s, s);
      object.rotation.z = Math.sin(t * 1.6) * 0.03;
    },
  };
}
