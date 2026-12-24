/**
 * Bàn thiên thể: mặt gỗ sơn màu đêm khảm sao đồng, Mặt Trời là ngọn đèn ở giữa, Trái Đất trượt trên ray đồng,
 * Mặt Trăng chạy trên vòng quanh Trái Đất. Trái Đất chỉ sáng ở nửa quay về Mặt Trời.
 */
import * as THREE from "three";
import { Parts, V, canvas, craft, lathe, mix, rng, sph } from "../kit";
import { airy, halo, type Air, type Slices } from "./nature-air";
import { outline } from "./nature-land";
import { makeMoon, makeSun } from "./nature-sky";
import type { Spot } from "./nature-places";

export const SPACE = { a: 4.1, b: 2.75, n: 2.5 };
const RAIL = { rx: 3.0, rz: 1.85, x: 0, z: 0.05 };
const TOP = 0.42;
const EARTH_Y = 2.0;

/** Lục địa vẽ tay (kinh độ, vĩ độ), giản lược cho mắt bé nhưng đúng chỗ. */
const LANDS: [number, number][][] = [
  [[-165, 66], [-130, 71], [-95, 73], [-80, 66], [-60, 55], [-66, 45], [-80, 32], [-82, 26], [-97, 26], [-90, 17], [-80, 8], [-96, 16], [-110, 24], [-124, 40], [-130, 54], [-152, 59]],
  [[-78, 9], [-60, 9], [-36, -6], [-40, -22], [-56, -36], [-68, -53], [-74, -48], [-71, -20], [-81, -5]],
  [[-16, 28], [-6, 35], [11, 36], [32, 31], [43, 12], [51, 11], [40, -4], [39, -20], [28, -33], [18, -34], [12, -16], [9, 4], [-8, 5], [-17, 14]],
  [[-9, 38], [-2, 44], [-4, 49], [8, 54], [6, 60], [18, 69], [40, 67], [70, 72], [105, 77], [140, 73], [178, 68], [162, 59], [142, 58], [135, 44], [122, 39], [121, 29], [109, 20], [107, 11], [102, 12], [100, 3], [97, 17], [88, 22], [80, 8], [72, 20], [60, 25], [56, 18], [44, 13], [35, 30], [27, 37], [20, 37], [12, 44], [3, 42]],
  [[114, -22], [130, -12], [137, -15], [142, -11], [153, -27], [148, -38], [134, -33], [116, -34]],
  [[-52, 60], [-22, 70], [-20, 81], [-60, 81], [-55, 70]],
  [[97, 4], [105, -5], [103, -3], [100, 2]], [[110, 1], [117, 6], [116, -3], [111, -2]], [[132, -1], [148, -7], [140, -8]], [[131, 32], [140, 37], [143, 44], [139, 36]], [[45, -14], [50, -16], [46, -25], [44, -20]], [[-6, 51], [0, 51], [-3, 58]],
];

function earthMap(): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const t = canvas(W, H, (c) => {
    c.fillStyle = "#3f93c6";
    c.fillRect(0, 0, W, H);
    const draw = (grow: number, color: string) => {
      c.fillStyle = c.strokeStyle = color;
      c.lineWidth = grow;
      c.lineJoin = "round";
      for (const land of LANDS)
        for (const dx of [-W, 0, W]) {
          const p = land.map(([lon, lat]) => [((lon + 180) / 360) * W + dx, ((90 - lat) / 180) * H] as const);
          c.beginPath();
          p.forEach(([x, y], i) => {
            const [nx, ny] = p[(i + 1) % p.length]!;
            if (!i) c.moveTo((x + nx) / 2, (y + ny) / 2);
            else c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
          });
          const [x0, y0] = p[0]!;
          const [x1, y1] = p[1]!;
          c.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
          c.closePath();
          c.fill();
          c.stroke();
        }
    };
    draw(30, "#6ab7d6");
    draw(9, "#8fb95a");
    // sa mạc và rừng: vệt màu mềm
    c.globalAlpha = 0.5;
    for (const [lon, lat, rx, ry, color] of [[10, 23, 58, 15, "#e4c987"], [45, 24, 24, 14, "#e4c987"], [133, -25, 26, 14, "#dcb877"], [95, 42, 40, 11, "#d8c98c"], [-60, -6, 30, 18, "#5f9a45"], [22, 0, 24, 14, "#5f9a45"], [90, 60, 90, 14, "#6fa35a"]] as const) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(((lon + 180) / 360) * W, ((90 - lat) / 180) * H, rx, ry, 0, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    c.fillStyle = "#f7f8f6";
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, H - 42 - 9 * Math.sin((x / W) * Math.PI * 8) - 5 * Math.sin((x / W) * Math.PI * 14));
    c.lineTo(W, H);
    c.fill();
    c.beginPath();
    c.moveTo(0, 0);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, 26 + 7 * Math.sin((x / W) * Math.PI * 10));
    c.lineTo(W, 0);
    c.fill();
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Mặt bàn sơn màu đêm, vẽ sao và hai vành quỹ đạo mờ. */
function plateMap(): THREE.CanvasTexture {
  const S = 128;
  const W = Math.round(SPACE.a * 2 * S);
  const H = Math.round(SPACE.b * 2 * S);
  return canvas(W, H, (c) => {
    const g = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.55);
    g.addColorStop(0, "#4a5a92");
    g.addColorStop(0.5, "#2d3a6b");
    g.addColorStop(1, "#1c2548");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const r = rng(14);
    for (let i = 0; i < 150; i++) {
      const x = r() * W;
      const y = r() * H;
      const s = 1.4 + r() * r() * 7;
      c.globalAlpha = 0.45 + r() * 0.5;
      c.fillStyle = r() > 0.3 ? "#e9c46a" : "#dfe6ff";
      c.beginPath();
      if (s < 4) c.arc(x, y, s * 0.6, 0, 7);
      else
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const q = k % 2 ? s * 0.4 : s * 1.5;
          c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
        }
      c.fill();
    }
    c.globalAlpha = 1;
  });
}

export interface Space {
  group: THREE.Group;
  spots: Record<string, Spot>;
  /** spin, orbit, lunar: tốc độ 0..1. asking: đang đố bé, mọi thứ về chỗ đỗ. */
  update(t: number, dt: number, mood: { spin: number; orbit: number; lunar: number }, still: boolean, asking: boolean): void;
}

export function* makeSpace(air: Air, group: THREE.Group): Slices<Space> {
  const brass = airy(craft({ rough: 0.3, metal: 0.5, grain: 0.04, bump: 0, rim: 0.4 }), air, { bare: true, extra: { key: "brasslit", light: "outgoingLight += diffuseColor.rgb * .14;" } });

  // mặt bàn: đĩa phẳng bo mép
  const { p, out } = outline(SPACE.a - 0.02, SPACE.b - 0.02, SPACE.n, 120);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const rows: [number, number, number][] = [[0.001, 0, TOP], [0.5, 0, TOP], [1, 0.1, TOP], [1, 0.05, TOP - 0.012], [1, 0.015, TOP - 0.045], [1, 0, TOP - 0.1], [1, 0, 0.2]];
  rows.forEach(([k, pull, y], j) =>
    p.forEach(([x, z], i) => {
      const px = (x - out[i]![0] * pull) * k;
      const pz = (z - out[i]![1] * pull) * k;
      pos.push(px, y, pz);
      uv.push(px / (2 * SPACE.a) + 0.5, 0.5 - pz / (2 * SPACE.b));
      if (j < rows.length - 1) {
        const a = j * 120 + i;
        const b = j * 120 + ((i + 1) % 120);
        idx.push(a, b, a + 120, b, b + 120, a + 120);
      }
    }),
  );
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const plate = new THREE.Mesh(g, airy(craft({ vc: false, map: plateMap(), rough: 0.5, grain: 0.08, bump: 0, rim: 0.1 }), air, { bare: true }));
  plate.receiveShadow = true;
  group.add(plate);
  yield;

  // ray đồng và trụ đỡ Mặt Trời
  const railCurve = new THREE.CatmullRomCurve3(Array.from({ length: 64 }, (_, i) => V(RAIL.x + Math.cos((i / 64) * Math.PI * 2) * RAIL.rx, TOP + 0.02, RAIL.z + Math.sin((i / 64) * Math.PI * 2) * RAIL.rz)), true);
  new Parts()
    .add(new THREE.TubeGeometry(railCurve, 160, 0.045, 10, true), 0xe0ae50)
    .add(lathe([[0.62, TOP - 0.02], [0.6, TOP + 0.06], [0.34, TOP + 0.14], [0.13, TOP + 0.34], [0.085, TOP + 0.8], [0.075, 1.4], [0.075, 1.7]], 40), 0xd9a441)
    .mesh(brass, group);
  yield;

  const sun = makeSun(air, 0.76);
  sun.group.position.set(0, 2.36, 0);
  sun.glow.material.uniforms.uPower!.value = 0.62;
  group.add(sun.group);
  yield;

  // Trái Đất: trụ đồng trượt trên ray, trục nghiêng 23 độ
  const carriage = new THREE.Group();
  const stand = new Parts()
    .add(lathe([[0.24, TOP + 0.0], [0.25, TOP + 0.09], [0.14, TOP + 0.16], [0.05, TOP + 0.26], [0.042, EARTH_Y - 0.6]], 28), 0xd9a441)
    .add(sph(0.07, 16, 12), 0xe6b95c, { p: [0, EARTH_Y - 0.6, 0] })
    .mesh(brass, carriage);
  stand.receiveShadow = true;
  const globe = new THREE.Group();
  globe.position.y = EARTH_Y;
  carriage.add(globe);
  const tilt = new THREE.Group();
  tilt.rotation.z = -0.41;
  globe.add(tilt);
  const spin = new THREE.Group();
  tilt.add(spin);
  const R = 0.62;
  const earthMat = airy(craft({ vc: false, map: earthMap(), rough: 0.62, grain: 0.08, bump: 0, rim: 0 }), air, {
    glows: true,
    extra: {
      key: "earth",
      light: `vec3 sd = normalize(uSunAt - vAir);
float lam = dot(airN, sd);
float dayPart = smoothstep(-.06, .2, lam);
vec3 dayC = diffuseColor.rgb * (.66 + .5 * saturate(lam)) * vec3(1.05, 1., .93);
vec3 nightC = diffuseColor.rgb * vec3(.055, .075, .16) + vec3(.004, .006, .016);
outgoingLight = mix(nightC, dayC, dayPart);
outgoingLight += vec3(.35, .6, 1.) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * (.08 + .5 * dayPart);`,
    },
  });
  spin.add(new THREE.Mesh(sph(R, 64, 44), earthMat));
  yield;
  // ngôi nhà nhỏ ở Việt Nam: bé theo dõi nhà mình đi từ ngày sang đêm
  const home = new Parts()
    .add(new THREE.BoxGeometry(0.09, 0.08, 0.08), 0xfff3df, { p: [0, 0.04, 0] })
    .add(new THREE.CylinderGeometry(0.001, 0.088, 0.075, 4, 1).rotateY(Math.PI / 4), 0xe8604a, { p: [0, 0.115, 0] });
  const pin = home.mesh(
    airy(craft({ rough: 0.7, grain: 0, bump: 0, rim: 0.1 }), air, {
      glows: true,
      extra: { key: "pinhouse", light: "float hd = smoothstep(-.2, .25, dot(normalize(vAir - (uSunAt * 0. + vAir)) , airN) + dot(airN, normalize(uSunAt - vAir)));\noutgoingLight = diffuseColor.rgb * mix(.3, 1.15, hd);" },
    }),
    spin,
    false,
    false,
  );
  const lon = (107 / 180) * Math.PI;
  const lat = (15 / 180) * Math.PI;
  const dir = V(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
  pin.position.copy(dir).multiplyScalar(R - 0.005);
  pin.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
  pin.scale.setScalar(1.35);

  // vòng đồng và Mặt Trăng
  const lunarR = 1.08;
  const ring = new Parts().add(new THREE.TorusGeometry(lunarR, 0.014, 8, 96).rotateX(Math.PI / 2), 0xe0ae50).mesh(brass, globe, false, false);
  ring.rotation.z = 0.09;
  const moon = makeMoon(air, 0.19, false);
  moon.glow.visible = false;
  const moonMat = (moon.spin.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
  const inner = moonMat.onBeforeCompile;
  moonMat.onBeforeCompile = (s, r) => {
    inner.call(moonMat, s, r);
    s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight = diffuseColor.rgb * mix(vec3(.06, .075, .13), vec3(1.04, 1., .9), smoothstep(-.08, .35, dot(airN, normalize(uSunAt - vAir))));\n#include <opaque_fragment>");
  };
  moonMat.toneMapped = false;
  moonMat.customProgramCacheKey = () => "space-moon";
  ring.add(moon.group);
  const earthGlow = halo(0x5fa8ff, 1.15, 0.3);
  earthGlow.position.z = -0.4;
  globe.add(earthGlow);
  group.add(carriage);
  yield;

  let where = 0.12;
  let turn = 2.2;
  let lunar = 0.9;
  let big = 1;
  let bigMoon = 1;
  const PARK = 0.12;
  /** Lúc đố: Trái Đất lùi ra trước một chút, Mặt Trăng ra hẳn bên phải và xa hơn, để ba vòng chọn cách nhau. */
  const PARK_ASKED = 0.42;
  let far = 1;
  const world = V();
  const spots: Record<string, Spot> = {
    sun: { at: V(0, 2.36, 0), r: 1.25, body: sun.spin },
    earth: { at: V(2.6, EARTH_Y, 0.9), r: 0.74, body: spin },
    moon: { at: V(), r: 0.33, body: moon.spin },
  };
  return {
    group,
    spots,
    update(t, dt, mood, still, asking) {
      const ease = still ? 1 : 1 - Math.exp(-dt * 2.2);
      if (mood.orbit > 0.05) where -= dt * 0.62 * mood.orbit;
      else {
        // về chỗ đỗ gần nhất phía trước, bên phải
        const park = asking ? PARK_ASKED : PARK;
        const goal = park + Math.round((where - park) / (Math.PI * 2)) * Math.PI * 2;
        where += (goal - where) * ease;
      }
      turn += dt * mix(0.12, 0.95, mood.spin);
      if (asking) {
        const goal = Math.round(lunar / (Math.PI * 2)) * Math.PI * 2;
        lunar += (goal - lunar) * ease;
      } else lunar -= dt * mix(0.06, 0.95, mood.lunar);
      const close = 1 - mood.orbit;
      big += ((1 + 0.42 * close * Math.max(mood.spin > 0.5 ? 1 : 0, 0.25)) - big) * ease;
      bigMoon += ((mood.lunar > 0.5 ? 1.45 : 1) - bigMoon) * ease;
      far += ((asking ? 1.18 : 1) - far) * ease;
      ring.scale.setScalar(far);
      carriage.position.set(RAIL.x + Math.cos(where) * RAIL.rx, 0, RAIL.z + Math.sin(where) * RAIL.rz);
      globe.scale.setScalar(big);
      spin.rotation.y = turn;
      moon.group.position.set(Math.cos(lunar) * lunarR, 0, Math.sin(lunar) * lunarR);
      moon.group.scale.setScalar(bigMoon);
      // tia không bao giờ chĩa thẳng xuống trụ đỡ
      sun.spin.rotation.z = Math.PI / 12 + 0.06 * Math.sin(t * 0.6);
      sun.glow.scale.setScalar(1 + 0.02 * Math.sin(t * 1.4));
      group.updateWorldMatrix(true, true);
      air.uSunAt.value.copy(sun.group.getWorldPosition(world));
      group.worldToLocal(globe.getWorldPosition(spots.earth!.at));
      group.worldToLocal(moon.group.getWorldPosition(spots.moon!.at));
    },
  };
}
