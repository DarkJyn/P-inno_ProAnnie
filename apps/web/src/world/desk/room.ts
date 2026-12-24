/**
 * Căn phòng: tường vữa có nắng cửa sổ vẽ sẵn, mặt bàn gỗ, một đèn đổ bóng (nắng xiên từ trái), và lớp gần mắt
 * (mép bàn gỗ sẫm có rãnh khắc chỗ câu nói, lớp hoà màu / tối phòng khi nghe).
 */
import * as THREE from "three";
import { C, V, canvas, craft, disposeTree, noiseFill, rng, woodTex } from "./kit";
import { lipInset, type Rect } from "./layout";

export const WALL_Z = -8.5;
/** Hướng nắng: từ cửa sổ bên trái, trên cao, hơi chếch về phía bé. */
const SUN_FROM = V(-13.5, 17, 11.5);
/** Bán kính vệt nắng thường dùng. */
const SUN_REACH = 12.5;
/** Tường không qua tông màu của máy ảnh nên nâng sáng riêng, cho khớp với bàn. */
const WALL_LIFT = 1.08;

/** Vẽ ở độ phân giải thấp rồi phóng lên: mờ mềm mà không cần ctx.filter (Safari không có). */
function soft(c: CanvasRenderingContext2D, w: number, h: number, scale: number, paint: (s: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = Math.ceil(w / scale);
  el.height = Math.ceil(h / scale);
  const s = el.getContext("2d")!;
  s.scale(1 / scale, 1 / scale);
  paint(s);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  c.drawImage(el, 0, 0, el.width * scale, el.height * scale);
}

function leafyBranch(c: CanvasRenderingContext2D, x: number, y: number, len: number, seed: number) {
  const r = rng(seed);
  c.lineWidth = len * 0.022;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x - len * 0.45, y + len * 0.42, x - len, y + len * 0.5);
  c.stroke();
  for (let i = 0; i < 17; i++) {
    const u = i / 16;
    const bx = x - len * (0.9 * u + 0.1 * u * u);
    const by = y + len * (0.84 * u - 0.34 * u * u);
    c.save();
    c.translate(bx, by);
    c.rotate((i % 2 ? 1 : -1) * 1.05 + 2.5 + r() * 0.5);
    c.beginPath();
    c.ellipse(len * 0.09, 0, len * (0.085 + 0.03 * r()), len * 0.034, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}

/** Tường: 52 × 26 đơn vị, 2048 × 1024 px. Toạ độ vẽ trùng toạ độ phòng nên nắng nằm đúng chỗ đèn thật chiếu tới. */
function wallTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const u = W / 52;
  const px = (x: number) => (x + 26) * u;
  const py = (y: number) => H - (y + 1) * u;
  return canvas(W, H, (c) => {
    const base = c.createLinearGradient(0, py(15), 0, py(0));
    base.addColorStop(0, "#3f6a5c");
    base.addColorStop(0.45, "#568271");
    base.addColorStop(0.86, "#5f8a77");
    base.addColorStop(1, "#4b6f60");
    c.fillStyle = base;
    c.fillRect(0, 0, W, H);

    // mảng vữa loang rất nhẹ
    const r = rng(4);
    soft(c, W, H, 24, (s) => {
      for (let i = 0; i < 220; i++) {
        s.globalAlpha = 0.07;
        s.fillStyle = r() > 0.5 ? "#8dbba6" : "#2f5548";
        s.beginPath();
        s.ellipse(r() * W, r() * H, 40 + r() * 150, 20 + r() * 60, r() * 3, 0, Math.PI * 2);
        s.fill();
      }
    });

    // quầng nắng dội quanh cửa sổ
    const halo = c.createRadialGradient(px(-5.4), py(6.8), 10, px(-5.4), py(6.8), 10 * u);
    halo.addColorStop(0, "rgba(255,214,150,.30)");
    halo.addColorStop(1, "rgba(255,214,150,0)");
    c.fillStyle = halo;
    c.fillRect(0, 0, W, H);

    // nắng qua cửa sổ sáu ô: cạnh đứng giữ đứng, cạnh ngang dốc xuống về phía nắng đi (trái → phải)
    const el = document.createElement("canvas");
    el.width = W;
    el.height = H;
    const p = el.getContext("2d")!;
    soft(p, W, H, 4, (s) => {
      s.setTransform(0.25, 0.056, 0, 0.25, 0, 0);
      const skew = (x: number) => -0.225 * px(x);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) {
          const x = -9.6 + i * 3.15;
          const y = 10.6 - j * 3.75;
          const w = 2.85 * u;
          const h = 3.45 * u;
          const top = py(y) + skew(-9.6);
          const g = s.createLinearGradient(px(x), top, px(x) + w, top + h);
          g.addColorStop(0, "#ffe2a9");
          g.addColorStop(1, "#f3bd78");
          s.fillStyle = g;
          s.fillRect(px(x), top, w, h);
        }
      }
    });
    p.globalCompositeOperation = "destination-out";
    soft(p, W, H, 7, (s) => {
      s.fillStyle = s.strokeStyle = "rgba(0,0,0,.62)";
      leafyBranch(s, px(0.4), py(9.4), 5.6 * u, 31);
      leafyBranch(s, px(-6.6), py(11.2), 3.4 * u, 47);
    });
    c.globalAlpha = 0.6;
    c.drawImage(el, 0, 0);
    c.globalAlpha = 1;

    // hạt vữa li ti và bóng tụ ở chân tường
    noiseFill(c, W, H, 7000, 8, 0.028);
    const foot = c.createLinearGradient(0, py(3.2), 0, py(0));
    foot.addColorStop(0, "rgba(34,30,22,0)");
    foot.addColorStop(1, "rgba(34,26,18,.5)");
    c.fillStyle = foot;
    c.fillRect(0, py(3.2), W, H - py(3.2));
  });
}

/** Khuôn nắng trên bàn: vùng sáng rộng, rìa lốm đốm bóng lá, ngoài rìa còn sáng mờ nên không thấy vành đèn. */
function sunCookie(): THREE.CanvasTexture {
  const N = 512;
  return canvas(N, N, (c) => {
    c.fillStyle = "#59616a";
    c.fillRect(0, 0, N, N);
    soft(c, N, N, 14, (s) => {
      s.fillStyle = "#fff6e6";
      s.beginPath();
      s.ellipse(N / 2, N * 0.5, N * 0.31, N * 0.33, 0, 0, Math.PI * 2);
      s.fill();
    });
    soft(c, N, N, 6, (s) => {
      s.fillStyle = s.strokeStyle = "rgba(78,82,84,.6)";
      leafyBranch(s, N * 0.4, N * 0.03, N * 0.36, 5);
      leafyBranch(s, N * 0.98, N * 0.02, N * 0.34, 9);
    });
  });
}

/** Mặt bàn: gỗ sáng, nhiều tấm ván, tối dần về sát tường. */
function deskTop(): THREE.Mesh {
  const map = woodTex(C.oak, "#8a4f22", "#f6d3a0", 7, 4, 1024, 1024);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  const w = 56;
  const d = 54.4;
  const g = new THREE.PlaneGeometry(w, d, 1, 24);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, WALL_Z + d / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const near = Math.min(1, Math.max(0, (pos.getZ(i) - WALL_Z) / 5));
    const k = 0.52 + 0.48 * Math.sqrt(near);
    col.set([k, k * (0.95 + 0.05 * near), k * (0.9 + 0.1 * near)], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, craft({ map, rough: 0.5, grain: 0.05, bump: 0, rim: 0, env: 0.8, freq: 5 }));
  m.receiveShadow = true;
  m.userData.ghost = true;
  return m;
}

/** Ánh phản chiếu: cửa sổ sáng bên trái, tường xanh, mặt bàn hắt ấm lên. */
function environment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const s = new THREE.Scene();
  const box = (color: number, power: number, size: [number, number, number], at: [number, number, number]) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(...size),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
    );
    m.position.set(...at);
    s.add(m);
  };
  box(0x9db8ae, 0.75, [30, 20, 30], [0, 5, 0]);
  box(0xd99a5a, 0.85, [30, 0.2, 30], [0, -4, 0]);
  for (const y of [3, 8.5]) for (const z of [-1, 5]) box(0xffe2b0, 11, [0.2, 4.6, 5], [-13, y, z]);
  box(0xffd9b0, 1.6, [10, 6, 0.2], [2, 8, 14]);
  const pm = new THREE.PMREMGenerator(renderer);
  const target = pm.fromScene(s, 0.02);
  pm.dispose();
  disposeTree(s);
  return target;
}

export interface Room {
  scene: THREE.Scene;
  sun: THREE.SpotLight;
  environment: THREE.Texture;
  /** Hướng nắng vào giữa cảnh; `spread` = nửa bề sâu của cảnh, vệt nắng toả rộng cho vừa. */
  aimSun(center: THREE.Vector3, spread?: number): void;
  /** Annie đang nghe, 0..1: phòng SÁNG và ấm lên một chút. Không cảnh nào được làm tối phòng (bé sợ). */
  setGlow(glow: number): void;
  dispose(): void;
}

export function createRoom(renderer: THREE.WebGLRenderer, shadowSize: number): Room {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3f6a5c);
  const env = environment(renderer);
  scene.environment = env.texture;

  scene.environmentIntensity = 0.55;
  const hemi = new THREE.HemisphereLight(0xe6f0ea, 0xd89a62, 0.95);
  const fill = new THREE.DirectionalLight(0xffecd8, 0.85);
  fill.position.set(3, 6, 14);
  const sun = new THREE.SpotLight(0xffd3a0, 5.0, 0, 0.47, 0.3, 0);
  sun.map = sunCookie();
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.radius = 3.2;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.045;
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 60;
  scene.add(hemi, fill, sun, sun.target);

  const wallMat = new THREE.MeshBasicMaterial({ map: wallTexture(), toneMapped: false });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(52, 26), wallMat);
  wall.position.set(0, 12, WALL_Z);
  const desk = deskTop();
  scene.add(wall, desk);

  const base = { hemi: hemi.intensity, fill: fill.intensity, sun: sun.intensity };
  const room: Room = {
    scene,
    sun,
    environment: env.texture,
    aimSun(center, spread = 0) {
      sun.angle = Math.atan(Math.min(19, Math.max(SUN_REACH, spread * 2.2)) / SUN_FROM.length());
      sun.target.position.copy(center);
      sun.position.copy(center).add(SUN_FROM);
    },
    setGlow(glow) {
      hemi.intensity = base.hemi * (1 + 0.12 * glow);
      fill.intensity = base.fill * (1 + 0.15 * glow);
      const w = WALL_LIFT * (1 + 0.07 * glow);
      wallMat.color.setRGB(w * (1 + 0.05 * glow), w, w * (1 - 0.03 * glow), THREE.LinearSRGBColorSpace);
    },
    dispose() {
      disposeTree(scene);
      sun.map?.dispose();
      sun.dispose();
      env.dispose();
    },
  };
  room.aimSun(V(0, 1.2, 0));
  room.setGlow(0);
  return room;
}

// ---------------------------------------------------------------- lớp gần mắt

/** Mép bàn vẽ đúng từng điểm ảnh: cạnh trên bo sáng, mặt gỗ sẫm, rãnh phay bo tròn ôm câu nói (`grooved` false: mép trơn, cho màn không có câu nói). */
function lipTexture(w: number, h: number, dpr: number, grooved: boolean): THREE.CanvasTexture {
  const wood = woodTex(0x74432d, "#371a0e", "#b5784d", 21, 1, 1024, 160).image as HTMLCanvasElement;
  const t = canvas(Math.round(w * dpr), Math.round(h * dpr), (c) => {
    c.scale(dpr, dpr);
    const tile = 1024 * Math.max(0.55, h / 160);
    for (let x = 0; x < w; x += tile) c.drawImage(wood, x, 0, tile + 1, h);
    const shade = c.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "rgba(255,214,158,.78)");
    shade.addColorStop(0.03, "rgba(255,200,138,.56)");
    shade.addColorStop(0.09, "rgba(255,184,120,.2)");
    shade.addColorStop(0.15, "rgba(255,170,110,.04)");
    shade.addColorStop(0.5, "rgba(30,10,4,.06)");
    shade.addColorStop(1, "rgba(24,8,3,.42)");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
    if (!grooved) return;

    // rãnh phay: lòng tối hơn, mép trên đổ bóng, mép dưới hứng sáng
    const mx = lipInset(w);
    const y0 = h * 0.17 + 4;
    const y1 = h - Math.max(7, h * 0.08);
    const rr = Math.min(22, (y1 - y0) / 2);
    const groove = (dy: number) => {
      c.beginPath();
      c.roundRect(mx, y0 + dy, w - mx * 2, y1 - y0, rr);
    };
    c.save();
    groove(0);
    c.clip();
    const inner = c.createLinearGradient(0, y0, 0, y1);
    inner.addColorStop(0, "rgba(22,7,2,.62)");
    inner.addColorStop(0.16, "rgba(22,7,2,.36)");
    inner.addColorStop(1, "rgba(22,7,2,.24)");
    c.fillStyle = inner;
    c.fillRect(0, 0, w, h);
    c.restore();
    c.lineWidth = 1.5;
    const rim = c.createLinearGradient(0, y0, 0, y1);
    rim.addColorStop(0, "rgba(18,5,1,.75)");
    rim.addColorStop(0.55, "rgba(60,24,10,.2)");
    rim.addColorStop(1, "rgba(255,196,138,.5)");
    c.strokeStyle = rim;
    groove(0);
    c.stroke();
  });
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

const VEIL_VERTEX = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
/**
 * Mép ảnh trầm rất nhẹ. Khi Annie nghe: nắng xiên từ cửa sổ, quầng sáng quanh Annie và cái cốc, hạt nắng lững lờ bay.
 * Chỉ thêm ánh sáng, không phủ tối. Nhiễu một mức xám chống vằn.
 */
const VEIL_FRAGMENT = `varying vec2 vUv; uniform vec2 uSize; uniform vec4 uA, uB; uniform float uGlow, uTime;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float halo(vec4 e) { float d = length((vUv * uSize - e.xy) / e.zw); return smoothstep(1.7, .85, d) * smoothstep(.45, .95, d); }
float rays(vec2 p) {
  vec2 d = p - vec2(-.12, 1.18);
  float a = atan(d.y, d.x);
  float r = .5 + .5 * sin(a * 23. + uTime * .13) * sin(a * 11. - uTime * .09 + 1.3);
  return r * smoothstep(1.5, .15, length(d));
}
float motes(vec2 px) {
  float s = 0., unit = min(uSize.x, uSize.y);
  for (int i = 0; i < 18; i++) {
    float n = float(i) + 1.;
    vec2 c = vec2(h1(n) + .03 * sin(uTime * (.2 + .2 * h1(n + 7.)) + n), fract(h1(n + 31.) + uTime * (.008 + .012 * h1(n + 3.))));
    float r = unit * (.004 + .007 * h1(n + 13.));
    float d = length(px - c * uSize) / r;
    float fade = smoothstep(0., .12, c.y) * smoothstep(1., .85, c.y);
    s += (exp(-d * d * 1.4) + .22 * exp(-d * d * .12)) * fade * (.55 + .45 * sin(uTime * (.7 + h1(n + 5.)) + n * 2.));
  }
  return clamp(s, 0., 1.);
}
void main() {
  vec2 q = (vUv - vec2(.5, .54)) * vec2(1.12, 1.06);
  float edge = smoothstep(.42, .86, length(q)) * .16;
  float light = 0.;
  if (uGlow > .002) light = uGlow * clamp(.15 * max(halo(uA), halo(uB)) + .13 * rays(vUv) + .85 * motes(vUv * uSize), 0., .9);
  edge *= 1. - uGlow;
  float a = max(edge, light) + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 128.;
  vec3 tint = mix(vec3(.2, .1, .05), vec3(1., .93, .76), light / max(light + edge, .001));
  gl_FragColor = vec4(tint, clamp(a, 0., 1.));
}`;

export interface Foreground {
  scene: THREE.Scene;
  /** 1 đơn vị = 1 CSS px, gốc ở góc dưới trái. */
  camera: THREE.OrthographicCamera;
  resize(w: number, h: number, lip: number, dpr: number): void;
  /** Màn không có câu nói thì mép bàn để trơn, không để cái khung trống. */
  setGroove(on: boolean): void;
  /** Hai quầng sáng khi nghe (toạ độ màn hình CSS px). */
  setPools(a: Rect, b: Rect): void;
  setGlow(glow: number, t: number): void;
  dispose(): void;
}

export function createForeground(environmentMap: THREE.Texture): Foreground {
  const scene = new THREE.Scene();
  scene.environment = environmentMap;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -500, 500);
  const key = new THREE.DirectionalLight(0xffd9a6, 2.6);
  key.position.set(-5, 7, 6);
  scene.add(new THREE.HemisphereLight(0xfff1dd, 0x9a6238, 1), key);

  const uniforms = {
    uSize: { value: new THREE.Vector2(1, 1) },
    uA: { value: new THREE.Vector4(0, 0, 1, 1) },
    uB: { value: new THREE.Vector4(0, 0, 1, 1) },
    uGlow: { value: 0 },
    uTime: { value: 0 },
  };
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({ uniforms, vertexShader: VEIL_VERTEX, fragmentShader: VEIL_FRAGMENT, transparent: true, depthWrite: false, depthTest: false }),
  );
  veil.renderOrder = -10;

  const shadeMap = canvas(4, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, "rgba(46,20,8,0)");
    g.addColorStop(0.6, "rgba(46,20,8,.14)");
    g.addColorStop(1, "rgba(46,20,8,.46)");
    c.fillStyle = g;
    c.fillRect(0, 0, 4, 64);
  });
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadeMap, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }),
  );
  shade.renderOrder = -9;
  // "transparent" để mép bàn vẽ SAU lớp ánh sáng: chữ trên mép luôn rõ như nhau
  const lipMat = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true });
  const lipMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lipMat);
  lipMesh.renderOrder = -8;
  scene.add(veil, shade, lipMesh);

  let height = 1;
  let grooved = true;
  let lipSize: [number, number, number] | null = null;
  const paintLip = () => {
    if (!lipSize) return;
    lipMat.map?.dispose();
    lipMat.map = lipTexture(...lipSize, grooved);
    lipMat.needsUpdate = true;
  };
  return {
    scene,
    camera,
    resize(w, h, lip, dpr) {
      height = h;
      camera.right = w;
      camera.top = h;
      camera.updateProjectionMatrix();
      uniforms.uSize.value.set(w, h);
      veil.scale.set(w, h, 1);
      veil.position.set(w / 2, h / 2, -400);
      shade.scale.set(w, 26, 1);
      shade.position.set(w / 2, lip + 13, -350);
      lipMesh.scale.set(w, lip, 1);
      lipMesh.position.set(w / 2, lip / 2, -300);
      lipSize = [w, lip, dpr];
      paintLip();
    },
    setGroove(on) {
      if (on === grooved) return;
      grooved = on;
      paintLip();
    },
    setPools(a, b) {
      const put = (v: THREE.Vector4, r: Rect) => v.set(r.x + r.w / 2, height - (r.y + r.h / 2), Math.max(1, r.w * 0.95), Math.max(1, r.h * 0.85));
      put(uniforms.uA.value, a);
      put(uniforms.uB.value, b);
    },
    setGlow(glow, t) {
      uniforms.uGlow.value = glow;
      uniforms.uTime.value = t;
    },
    dispose() {
      disposeTree(scene);
    },
  };
}
