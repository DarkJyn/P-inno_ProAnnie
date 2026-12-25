/**
 * Lõi bàn học 3D: phòng, đèn, máy quay, vật điều khiển, chạm, và việc thay bộ cảnh. Từng bộ cảnh nằm ở file riêng, nạp động.
 *
 * Quy tắc giữ cho đổi cảnh dồn dập vẫn an toàn:
 *  - `wanted` chỉ giữ cảnh MỚI NHẤT; đang nạp mà có cảnh khác tới thì cảnh cũ bị bỏ qua, không dựng.
 *  - cảnh đã rời thì `ctx` của nó mất hiệu lực: gọi muộn vào Annie hay onDemoEnd đều không tác dụng.
 *  - mỗi `cue` của bài làm luôn được báo xong đúng một lần, kể cả khi cảnh bị thay hoặc nạp lỗi.
 */
import * as THREE from "three";
import type { AnnieState } from "@proannie/edukit";
import { HELD_AT, HELD_HOP, createDeskAnnie } from "./annie";
import type { GripShape } from "./annieParts/bodyShape";
import { createCheer } from "./cheer";
import { CameraRig, SpringVec, cornersOf, fitCamera, screenPoints, type Insets } from "./camera";
import { ANNIE_CUP, CUP, Controls, boxAt, REST_LEAN, findSpot, liftCup, seatCup, seatOnDesk, type CupSeat, type Seat } from "./controls";
import { V, clamp, releaseShared, ss, thinShadows } from "./kit";
import { GAP, boundsOf, grow, hull, layoutOf, lipHeight, lipInset, overlapDepth, tidyHotspots, type Pt, type Rect } from "./layout";
import { createLoadMeter, createQuality, type DeskQuality } from "./quality";
import { createForeground, createRoom } from "./room";
import type { DeskAnnie, DeskLayout, DeskSet, DeskSetContext, DeskSetFactory, DeskTouchable } from "./set";
import type { CreateDesk, CupMode, DeskHandle, DeskHotspot, DeskShot, DeskTap } from "./types";

type AnyFactory = DeskSetFactory<never>;

/** Bảng nạp động: mỗi loại cảnh một gói riêng, chỉ tải khi cần. */
const LOADERS: Record<DeskShot["type"], () => Promise<AnyFactory>> = {
  home: () => import("./home").then((m) => m.createSet as AnyFactory),
  aside: () => import("./home").then((m) => m.createAside as AnyFactory),
  stage: () => import("./stages/index").then((m) => m.createSet as AnyFactory),
  board: () => import("./board/index").then((m) => m.createSet as AnyFactory),
  show: () => import("./board/index").then((m) => m.createSet as AnyFactory),
  // Cảnh trò chơi chưa dựng: Annie đứng nói chuyện.
  game: () => Promise.resolve<AnyFactory>(emptySet),
};

/** Cảnh dự phòng khi gói cảnh hỏng: Annie vẫn đứng đó nói chuyện. */
const emptySet = (): DeskSet => ({
  group: new THREE.Group(),
  staging: { annie: { at: V(0, 0, 0), yaw: 0, scale: 1.1 }, frame: new THREE.Box3(V(-2.6, 0, -1), V(2.6, 3, 1.6)) },
  touchables: () => [],
  update: () => false,
  tick: () => {},
  dispose: () => {},
});

const LABEL = { cup: "Nói chuyện với Annie", bell: "Xong rồi", home: "Về bàn của Annie", key: "Ba mẹ (giữ một giây)", annie: "Annie" } as const;

/** Bề ngang và cao của Annie ở cỡ 1, tính cả tay vẫy. */
const ANNIE = { half: 1.4, height: 4.5, depth: 0.8 };
/** Annie giương lá sen thì cao thêm. */
const HELD_HEIGHT = 5.7;
/** Annie được chạm mép khung nội dung chừng này px (khung là hộp, vật thật bo tròn nên còn hở). */
const TOUCH_OK = 6;
const HOLD_MS = 1000;
const BOUNCE_MS = 620;
const GROW_S = 0.52;
const SHRINK_S = 0.2;
/** Các món của cảnh cũ thu lại lệch nhau tổng cộng chừng này; cảnh mới chỉ mọc khi cảnh cũ đã đi hết, để không khung hình nào phải vẽ cả hai. */
const SHRINK_SPREAD = 0.06;
/** Màn dọc: Annie cao từng này phần của mặt bàn nhìn thấy ở mọi cảnh, nên bé không thấy bạn lúc to lúc bé. */
const TALL_SHARE = { min: 0.32, max: 0.42, front: 0.36 };
/** Màn dọc: đầu Annie được lấn lên mép dưới của bài chừng này phần chiều cao bài, để hai bên thành một nhóm. Cảnh thiên nhiên diễn ngay mặt trước nên không lấn. */
const LAP = 0.1;
/** Đỉnh búi tóc ở tư thế cao nhất: đầu ngoảnh nghiêng, đang nhảy mừng. */
const BUN_TOP = 5.25;
/** Màn dọc: phải thấy một khoảng bàn (phần chiều cao màn) giữa búi tóc và mép khay, tấm lót. */
const BUN_GAP = 0.012;
/** Khoảng tường giữa nhà treo và cảnh bên dưới, px. */
const HOUSE_GAP = 32;
/** Cốc nhỏ của Annie cách cốc lớn và bàn tay chừng này px thì cả hai mới rõ dáng. */
const NEST_GAP = 8;
/** Cốc của Annie nghỉ cách tâm người chừng này (cỡ 1). */
const REST_X = 1.12;

interface Active {
  set: DeskSet;
  shot: DeskShot;
  /** Còn hiệu lực: chưa bị cảnh khác thay. */
  alive: boolean;
  born: number;
  /** Vật bộ cảnh đưa cho Annie cầm. */
  held: THREE.Object3D | null;
}
interface Leaving {
  set: DeskSet;
  since: number;
}
interface Press {
  id: string;
  tap: DeskTap | null;
  pointer: number;
  at: number;
  x: number;
  y: number;
}
interface Target {
  id: string;
  tap: DeskTap | null;
  bounce: THREE.Object3D | null;
  onTouch?(): void;
}

const backOut = (u: number) => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2);

/** Chừa quanh vật: chạm sát mép vật không phải là chạm chỗ trống. */
const NEAR_PX = 16;
/** Tì tay lâu hơn ngần này thì cú chạm mới được ưu tiên. */
const REST_MS = 600;
const EMPTY = "(trống)";

export const createDesk: CreateDesk = (canvas, opts) => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  renderer.info.autoReset = false;

  const quality = createQuality(applyQuality);
  let grade: DeskQuality = quality.current();
  /** Chỉ khi phát triển: ghi mức vẽ nặng nhất từ lúc đổi cảnh lên canvas (`data-load`) để máy soi giao diện đọc. */
  const loadMeter = process.env.NODE_ENV === "production" ? null : createLoadMeter();
  const room = createRoom(renderer, grade.shadowSize);
  const near = createForeground(room.environment);
  const rig = new CameraRig();
  const controls = new Controls();
  const annie: DeskAnnie = createDeskAnnie();
  const cheer = createCheer();
  room.scene.add(controls.world, annie.group, cheer.group);
  near.scene.add(controls.near);

  let W = 1;
  let H = 1;
  let lip = 64;
  let layout: DeskLayout = "wide";
  let nearRects: { house: Rect; key: Rect } = { house: { x: 0, y: 0, w: 0, h: 0 }, key: { x: 0, y: 0, w: 0, h: 0 } };

  let current: Active | null = null;
  const leaving: Leaving[] = [];
  let latest: DeskShot | null = null;
  let wanted: DeskShot | null = null;
  let loading = false;
  let pendingCue: number | null = null;

  let dead = false;
  let still = false;
  let playing = false;
  let playId = 0;
  let clock = 0;
  let frameNo = 0;
  let raf = 0;
  let last = 0;
  /** Annie đang nghe: phòng sáng lên (0..1). */
  let glow = 0;
  let glowGoal = 0;
  /** Vật dưới con trỏ chuột (máy tính): sáng, nhô lên một chút để biết là bấm được. */
  let hoverAt: Pt | null = null;
  let hoverDue = 0;
  let hoverId: string | null = null;
  const lifted = new Map<THREE.Object3D, { k: number; goal: number }>();
  let framed = false;
  let glanceUntil = 0;
  const sunAt = new SpringVec();
  const sunGoal = V(0, 1.2, 0);
  let spread = 0;
  let spreadGoal = 0;
  let annieAt = "";
  /** Chỗ Annie thật sự đứng: theo bộ cảnh, trừ khi lõi phải dời đi vì che mất bài. */
  let stand = { at: V(), scale: 1 };
  let annieHull: Pt[] = [];
  let cupRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  /** Bóng cả thân cốc của bé trên màn hình: cupRect chỉ ôm miệng cốc, đáy còn thò ra một phía. */
  let cupHull: Pt[] = [];
  let bellRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  let spots: DeskHotspot[] = [];
  let spotsKey = "";
  const bounces = new Map<THREE.Object3D, number>();
  let press: Press | null = null;

  // ------------------------------------------------------------ thay cảnh

  function endCue(cue: number) {
    if (pendingCue !== cue) return;
    pendingCue = null;
    opts.onDemoEnd(cue);
  }

  function contextFor(self: () => Active | null): DeskSetContext {
    const alive = () => !dead && (self()?.alive ?? true);
    const guarded: DeskAnnie = {
      group: annie.group,
      setState: (s) => alive() && annie.setState(s),
      lookAt: (p) => alive() && annie.lookAt(p),
      pointAt: (p) => alive() && annie.pointAt(p),
      hold(o) {
        if (!alive()) return;
        const a = self();
        const taller = !!a && !!a.held !== !!o;
        if (o && !heldBoxes.has(o)) heldBoxes.set(o, new THREE.Box3().setFromObject(o));
        if (a) a.held = o;
        else heldEarly = o;
        syncHands();
        if (taller) frameScene(false);
      },
      play: (a, slow, onEnd) => (alive() ? annie.play(a, slow, onEnd) : onEnd()),
      moveTo: (p, yaw, scale, instant) => alive() && annie.moveTo(p, yaw, scale, instant),
      setStill: () => {},
      update: () => {},
      dispose: () => {},
    };
    return {
      layout,
      annie: guarded,
      get still() {
        return still;
      },
      onDemoEnd: (cue) => alive() && endCue(cue),
      invalidate: () => alive() && self() !== null && frameScene(false),
    };
  }

  /** Hộp của vật cầm tay trong hệ của chính nó, đo một lần trước khi vào tay Annie. */
  const heldBoxes = new WeakMap<THREE.Object3D, THREE.Box3>();

  /** Vật bộ cảnh đưa cho Annie ngay trong lúc dựng, khi `Active` chưa có. */
  let heldEarly: THREE.Object3D | null = null;

  function retire(a: Active) {
    a.alive = false;
    annie.lookAt(null);
    annie.pointAt(null);
    if (a.held) annie.hold(null); // cốc của Annie thì để syncHands đặt xuống êm
    bounces.clear();
    tucked.clear();
    press = null;
    // bé chạm loạn: chỉ giữ một cảnh đang thu nhỏ, cảnh cũ hơn dọn ngay
    while (leaving.length) dropSet(leaving.pop()!.set);
    if (still) dropSet(a.set);
    else leaving.push({ set: a.set, since: clock });
  }

  function dropSet(set: DeskSet) {
    set.group.removeFromParent();
    set.dispose();
  }

  function build(shot: DeskShot, factory: AnyFactory | null) {
    const old = current;
    cheer.stop();
    current = null;
    if (old) retire(old);
    heldEarly = null;
    let self: Active | null = null;
    const ctx = contextFor(() => self);
    let set: DeskSet;
    try {
      set = factory ? factory(shot as never, ctx) : emptySet();
    } catch (e) {
      console.error("[desk] không dựng được cảnh", shot.type, e);
      set = emptySet();
      factory = null;
    }
    self = { set, shot, alive: true, born: clock + (old && !still ? SHRINK_S + SHRINK_SPREAD : 0), held: heldEarly };
    current = self;
    lighten();
    room.scene.add(set.group);
    if (!factory && pendingCue !== null) {
      const cue = pendingCue;
      setTimeout(() => !dead && endCue(cue), 400);
    }
    syncHands();
    frameScene(!framed);
  }

  /** Bóng đổ dùng lưới thưa. Sổ vẽ và giấy gấp đổi hình liên tục nên để nguyên. */
  function lighten() {
    if (current && current.shot.type !== "board" && current.shot.type !== "show") thinShadows(current.set.group);
  }

  function tryUpdate(shot: DeskShot): boolean {
    if (!current || LOADERS[current.shot.type] === undefined) return false;
    const family = (t: DeskShot["type"]) => (t === "show" ? "board" : t);
    if (family(current.shot.type) !== family(shot.type) || current.set.group.parent !== room.scene) return false;
    let ok = false;
    try {
      ok = current.set.update(shot);
    } catch (e) {
      console.error("[desk] không cập nhật được cảnh", shot.type, e);
    }
    if (!ok) return false;
    current.shot = shot;
    lighten();
    frameScene(false);
    return true;
  }

  async function settle() {
    if (loading) return;
    loading = true;
    while (wanted && !dead) {
      const shot: DeskShot = wanted;
      wanted = null;
      if (tryUpdate(shot)) continue;
      let factory: AnyFactory | null = null;
      try {
        factory = await LOADERS[shot.type]();
      } catch (e) {
        console.error("[desk] không nạp được cảnh", shot.type, e);
      }
      if (dead || wanted) continue;
      build(shot, factory);
    }
    loading = false;
  }

  function show(shot: DeskShot) {
    if (dead) return;
    const cue = shot.type === "board" ? shot.cue : null;
    if (pendingCue !== null && pendingCue !== cue) {
      const lost = pendingCue;
      queueMicrotask(() => !dead && opts.onDemoEnd(lost));
      pendingCue = null;
    }
    const before = latest?.type === "board" ? latest.cue : null;
    if (cue !== null && cue !== before) pendingCue = cue;
    latest = shot;
    loadMeter?.reset();
    near.setGroove(shot.type !== "aside");
    const lesson = shot.type === "board" || shot.type === "show";
    controls.setVisible({
      bell: lesson,
      bellTurn: lesson && shot.turn === "child",
      house: shot.type !== "home" && shot.type !== "aside",
      key: shot.type !== "aside",
    });
    wanted = shot;
    void settle();
  }

  /** Annie cầm cốc khi rảnh tay hoặc đang nghe; còn lại cốc úp cạnh chân, dây vẫn nối. */
  function syncHands() {
    if (!current) return;
    const idle = current.shot.type === "home" || current.shot.type === "aside" || controls.cupMode === "listening";
    const withCup = idle && !playing && !(current.held && controls.cupMode !== "listening");
    if (withCup) {
      controls.annieCup.position.set(0, 0, 0);
      controls.annieCup.rotation.set(0, 0, 0);
      controls.annieCup.scale.setScalar(1);
      annie.hold(controls.annieCup);
      return;
    }
    const cup = controls.annieCup;
    if (cup.parent !== controls.world) {
      // đặt cốc xuống: bay từ tay Annie tới chỗ nghỉ chứ không nhảy bụp
      cup.updateWorldMatrix(true, false);
      const from = cup.parent ? cup.matrixWorld.clone() : null;
      annie.hold(current.held);
      controls.world.add(cup);
      restAnnieCup();
      if (from && framed && !still) from.decompose(cup.position, cup.quaternion, cup.scale);
      else settleAnnieCup(1);
      return;
    }
    annie.hold(current.held);
    restAnnieCup();
  }

  const cupRest = { position: V(), quaternion: new THREE.Quaternion(1, 0, 0, 0), scale: 1 };
  function settleAnnieCup(k: number) {
    const cup = controls.annieCup;
    if (cup.parent !== controls.world) return;
    cup.position.lerp(cupRest.position, k);
    cup.quaternion.slerp(cupRest.quaternion, k);
    cup.scale.setScalar(cup.scale.x + (cupRest.scale - cup.scale.x) * k);
  }

  /** Cốc của bé nằm bên nào của Annie trên màn hình. */
  function cupSide(): 1 | -1 {
    const a = boundsOf(annieHull);
    return cupRect.x + cupRect.w / 2 < a.x + a.w / 2 ? -1 : 1;
  }

  function restAnnieCup() {
    if (current && controls.annieCup.parent === controls.world) findCupRest(stand);
  }

  /** Tìm chỗ nghỉ cho cốc nhỏ; trả về số px còn dính vào cốc lớn hoặc Annie (0 = thấy trọn dáng). */
  function findCupRest(a: { at: THREE.Vector3; scale: number }): number {
    if (!current) return 0;
    const side = cupSide();
    const s = 1.15 * a.scale;
    const wide = a.at.y > 0.3 ? 1.95 : REST_X;
    const y = CUP.height * ANNIE_CUP * s * 0.58;
    // cạnh chân Annie, chỗ gần nhất mà bé thấy trọn: không sau cốc lớn, không sau người, không trên bài
    const lid = CUP.mouth * ANNIE_CUP * s;
    const body = figure(a.at, a.scale);
    const { min, max } = current.set.staging.frame;
    const solid = current.shot.type === "stage" || current.shot.type === "board" || current.shot.type === "show";
    let best = Infinity;
    let clump = 0;
    for (const dx of [0, 0.15, 0.3, 0.45, 0.6, -0.15, -0.3, -0.6, -0.9, -1.2]) {
      for (const dz of [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.9, -0.4, -0.8, -1.2]) {
        const x = a.at.x + side * (wide + dx) * a.scale;
        const z = a.at.z + (0.35 + dz) * a.scale;
        const seen = boundsOf(hullOf(cornersOf(new THREE.Box3(V(x - lid, 0, z - lid * 0.7), V(x + lid, y * 1.8, z + lid * 0.7)))));
        const roomy = grow(seen, NEST_GAP);
        const hidden = overlapDepth(roomy, cupHull) + (a.at.y > 0.3 ? 0 : overlapDepth(roomy, body));
        const off = Math.max(0, 4 - seen.x, seen.x + seen.w - W + 4, (seen.y + seen.h - (H - lip) + 8) * 3); // mép bàn không được cắt đáy cốc
        const under = solid && x > min.x - lid && x < max.x + lid && z > min.z - lid && z < max.z + lid ? 60 : 0;
        const cost = Math.hypot(dx, dz * 0.7) + hidden + off + under;
        if (cost >= best) continue;
        best = cost;
        clump = hidden + off;
        cupRest.position.set(x, y, z);
      }
    }
    cupRest.scale = s;
    return clump;
  }

  // ------------------------------------------------------------ dàn khung

  const hullOf = (points: THREE.Vector3[]) => hull(points.map((p) => rig.toScreen(p)));
  const annieBox = (at: THREE.Vector3, s: number) =>
    new THREE.Box3(V(at.x - ANNIE.half * s, at.y, at.z - ANNIE.depth * s), V(at.x + ANNIE.half * s, at.y + ANNIE.height * s, at.z + ANNIE.depth * s));

  /** Các góc của vật Annie đang giương lên (lá sen), kể cả lúc nhún; rỗng khi tay không. */
  function heldCorners(at: THREE.Vector3, yaw: number, s: number): THREE.Vector3[] {
    const b = current?.held && heldBoxes.get(current.held);
    if (!b) return [];
    const top = b.clone();
    top.max.y += HELD_HOP * 1.5;
    return cornersOf(top).map((p) => p.add(HELD_AT).multiplyScalar(s).applyAxisAngle(V(0, 1, 0), yaw).add(at));
  }

  /** Hình bóng đứng của Annie trên màn hình: vai và tay, không kể khoảng đệm quanh người. */
  function silhouette(at: THREE.Vector3, s: number, height: number): Pt[] {
    const half = 1.15 * s;
    return hullOf([V(at.x - half, at.y, at.z), V(at.x + half, at.y, at.z), V(at.x + half, at.y + height * s, at.z), V(at.x - half, at.y + height * s, at.z)]);
  }

  /** Bài làm ở màn ngang: chừa thêm chỗ bên trái miệng cốc cho đáy cốc và cốc nhỏ của Annie. */
  const withBase = (r: Rect): Rect => ({ ...r, x: r.x - r.w * 0.5, w: r.w * 1.5 });
  /** Thân cốc nằm trên bàn, chiếu lên màn hình. */
  function outline(cup: CupSeat): Pt[] {
    const yaw = cup.yaw ?? 0;
    const ring = (along: number, r: number) =>
      Array.from({ length: 12 }, (_, i) => {
        const t = (i / 12) * Math.PI * 2;
        const flat = Math.cos(t) * r;
        return V(cup.position.x + (Math.sin(yaw) * along + Math.cos(yaw) * flat) * cup.scale, (0.6 + Math.sin(t) * r) * cup.scale, cup.position.z + (Math.cos(yaw) * along - Math.sin(yaw) * flat) * cup.scale);
      });
    return hullOf([...ring(-CUP.height / 2, CUP.base), ...ring(CUP.height / 2, CUP.mouth)]);
  }

  /** Dáng Annie: đầu và tay xoè, chân thon. Dùng để xếp vật điều khiển sát chân mà không đè người. */
  function figure(at: THREE.Vector3, s: number): Pt[] {
    const shape = [[0.55, 0], [1.15, 0.95], [1.15, 1.5], [1.05, 3.2], [0.9, ANNIE.height]] as const;
    return hullOf(shape.flatMap(([x, y]) => [V(at.x - x * s, at.y + y * s, at.z), V(at.x + x * s, at.y + y * s, at.z)]));
  }

  /** Annie có đang che thứ đang dạy hoặc vật để chọn không. Đứng phía sau thì không che được gì. */
  function hides(at: THREE.Vector3, s: number, choicesOnly = false): boolean {
    if (!current) return false;
    const { set, shot, held } = current;
    const mine = boundsOf(silhouette(at, s, held ? HELD_HEIGHT : ANNIE.height));
    const { frame } = set.staging;
    if (!choicesOnly && (shot.type === "stage" || shot.type === "board") && at.z > (frame.min.z + frame.max.z) / 2 && overlapDepth(mine, hullOf(cornersOf(frame))) > TOUCH_OK) return true;
    const spot = V();
    return set.touchables().some((x) => {
      if (x.tap?.on !== "choice" || x.object.getWorldPosition(spot).z > at.z) return false;
      return overlapDepth(mine, hull(screenPoints(x.object, rig))) > 0;
    });
  }

  function frameScene(snap: boolean) {
    if (!current || W < 2) return;
    const { set, shot, held } = current;
    const listening = controls.cupMode === "listening";
    const closeUp = listening && shot.type === "home";
    const st = set.staging;
    const fov = layout === "wide" ? 28 : layout === "tall" ? 32 : 34;
    rig.resize(W, H, fov);
    const usable = H - lip;
    const cupPx = (layout === "wide" ? clamp(H * 0.165, 84, 160) : clamp(W * 0.175, 92, 150)) * (shot.type === "aside" ? 0.8 : 1);
    const bellPx = cupPx * 0.94;
    const lesson = shot.type === "board" || shot.type === "show";
    const cornerHouse = shot.type !== "home" && shot.type !== "aside";
    let scale = st.annie.scale;
    const at = st.annie.at.clone();
    let box = annieBox(at, scale);
    let cup: CupSeat;
    let bell: Seat | null = null;

    if (closeUp) {
      // máy quay ghé sát: Annie áp cốc vào tai, cốc của bé to ở phía trước
      const insets: Insets =
        layout === "wide"
          ? { top: 34, bottom: lip + 26, left: W * 0.12, right: W * 0.36 }
          : { top: Math.max(60, H * 0.07), bottom: lip + usable * (layout === "tall" ? 0.3 : 0.33), left: W * 0.05, right: W * 0.16 };
      const podium = box.clone();
      podium.min.y = -0.05;
      const pose = fitCamera(cornersOf(podium), { width: W, height: H, fov, pitch: 0.14, yaw: layout === "wide" ? -0.1 : -0.05, insets, biasY: 0.9 });
      rig.aim(pose, snap || still);
      const px = layout === "wide" ? clamp(usable * 0.36, 130, 300) : clamp(W * 0.36, 140, 300);
      const mouth: Pt = layout === "wide" ? [W * 0.73, usable * 0.68] : [W * 0.62, usable - px * 0.72];
      const depth = rig.goal.position.distanceTo(V(at.x, at.y + 2 * scale, at.z)) * 0.8;
      cup = { ...liftCup(rig, mouth[0], mouth[1], px, depth), lifted: true };
      cupRect = boxAt(mouth, px);
      annieHull = hullOf(cornersOf(box));
    } else {
      const upright = layout !== "wide" && shot.type !== "home" && shot.type !== "aside";
      /** Màn dọc, Annie đứng phía bé so với bài: gom bài, Annie và cốc thành một nhóm. */
      const front = upright && at.z > (st.frame.min.z + st.frame.max.z) / 2;
      const row = layout !== "wide" && shot.type !== "home" && !front ? cupPx + GAP : 0;
      const insets: Insets =
        layout === "wide" ? { top: held ? Math.max(18, H * 0.03) : 18, bottom: lip + 14, left: 22, right: 22 } : { top: 26, bottom: lip + 14 + row, left: 14, right: 14 };
      const solve = () => {
        rig.aim(
          fitCamera([...cornersOf(st.frame), ...cornersOf(box), ...heldCorners(at, st.annie.yaw, scale)], { width: W, height: H, fov, pitch: st.pitch ?? 0.3, insets, biasY: layout === "wide" ? 0.62 : 0.55 }),
          false,
        );
      };
      solve();
      // Annie phải đủ lớn để làm bạn: bộ cảnh đặt quá nhỏ thì phóng thêm, tối đa một phần tư
      const tall = ANNIE.height * scale * rig.pxPerUnit(at);
      const least = usable * (layout === "wide" ? 0.42 : upright ? TALL_SHARE.min : 0.24);
      const most = upright ? usable * TALL_SHARE.max : Infinity;
      if (!front && (tall < least || tall > most)) {
        scale *= tall < least ? Math.min(1.25, least / tall) : most / tall;
        box = annieBox(at, scale);
        solve();
      }
      // luật chung: Annie không bao giờ đứng che bài hay vật để chọn. Màn dọc thì lùi về phía bé, màn ngang thì dạt sang bên;
      // vẫn vướng thì nhỏ dần, cùng lắm ra đứng sau bài, chỗ không che được gì.
      const away = at.x <= (st.frame.min.x + st.frame.max.x) / 2 ? -1 : 1;
      const stepAside = () => {
        const full = scale;
        for (let i = 0; i < 22 && hides(at, scale); i++) {
          if (layout === "wide") at.x += away * 0.35;
          else at.z += 0.6;
          if (i >= 6) scale = Math.max(full * 0.66, scale * 0.95);
          box = annieBox(at, scale);
          solve();
        }
        if (!hides(at, scale)) return;
        scale = full;
        at.set(st.annie.at.x, st.annie.at.y, st.frame.min.z - 1.2);
        box = annieBox(at, scale);
        solve();
      };
      /** Màn dọc: kéo Annie lên sát mép dưới của bài, cỡ gần như nhau ở mọi cảnh, và không rộng hơn bài. */
      let inward = 1;
      /** Cốc và Annie chen nhau ở góc thì bạn ấy nhỏ lại một chút, khoảng 6%. */
      let share = TALL_SHARE.front;
      const gather = () => {
        const { frame } = st;
        const middle = (frame.min.x + frame.max.x) / 2;
        const aside = Math.abs(st.annie.at.x - middle);
        const place = () => {
          box = annieBox(at, scale);
          solve();
        };
        // đang có vật để chọn thì không lấn chút nào: chúng nằm ngay mép trước và có thể còn đang mọc, chưa đo được
        const action = shot.type === "stage" && shot.script?.stage === "nature";
        // khay cảnh và tấm lót nằm bẹt: búi tóc phải cách hẳn mép dưới, cả khi Annie ngoảnh đầu hay nhún
        const flat = action || frame.max.y - frame.min.y < (frame.max.z - frame.min.z) * 0.7;
        const lap = flat ? 0 : set.touchables().some((x) => x.tap?.on === "choice") ? 0 : LAP;
        for (let i = 0; i < 9; i++) {
          scale *= clamp((usable * share) / (ANNIE.height * scale * rig.pxPerUnit(at)), 0.75, 1.35);
          at.x = middle + away * inward * Math.min(aside, Math.max(0, (frame.max.x - frame.min.x) / 2 - 1.1 * scale));
          const subject = boundsOf(hullOf(cornersOf(frame)));
          const head = boundsOf(silhouette(at, scale, flat ? BUN_TOP : ANNIE.height)).y - (flat ? H * BUN_GAP : 0);
          const perUnit = rig.toScreen(V(at.x, at.y, at.z + 0.5))[1] - rig.toScreen(at)[1];
          const down = subject.y + subject.h * (1 - lap) - head;
          at.z = Math.max(frame.max.z + 0.75 * scale, at.z + clamp((down / Math.max(4, perUnit)) * 0.5, -3, 3));
          place();
        }
        for (let i = 0; i < 14 && hides(at, scale, true); i++) {
          at.z += 0.35;
          place();
        }
      };
      const area: Rect = { x: 10, y: usable * 0.42, w: W - 20, h: usable * 0.58 - 6 };
      // Trong cả bài làm, cốc xin giúp và chuông mỗi thứ một góc cố định: bé học một lần là nhớ. Annie và bài xếp quanh chúng.
      let cupAt: Pt = [W - cupPx * 0.68, usable - cupPx * 0.64];
      let bellAt: Pt = [bellPx * 0.7, usable - bellPx * 0.72];
      for (let attempt = 0; attempt < 16; attempt++) {
        solve();
        if (front) gather();
        else stepAside();
        annieHull = hullOf(cornersOf(box));
        const content =
          shot.type === "home" || shot.type === "aside"
            ? set.touchables().map((x) => hull(screenPoints(x.object, rig)))
            : [hullOf(cornersOf(st.frame))];
        if (lesson) {
          const things = [figure(at, scale), ...content];
          const pressed = (r: Rect) => Math.max(...things.map((p) => overlapDepth(r, p)));
          // màn ngang đủ rộng: chừa cả thân cốc, kẻo tay Annie đè lên
          const cupHit = pressed(layout === "wide" ? withBase(boxAt(cupAt, cupPx, GAP / 2)) : boxAt(cupAt, cupPx, GAP / 2));
          const bellHit = pressed(boxAt(bellAt, bellPx, GAP / 2));
          const houseHit = pressed(grow(nearRects.house, layout === "wide" ? 4 : HOUSE_GAP / 2));
          const keyHit = pressed(grow(nearRects.key, 4));
          const clear = Math.max(cupHit, bellHit) <= 1 && houseHit <= 0 && keyHit <= 0;
          // cốc nhỏ của Annie cũng cần một chỗ riêng giữa bàn tay và cốc lớn
          cupRect = boxAt(cupAt, cupPx);
          cupHull = outline({ ...seatCup(rig, cupAt[0], cupAt[1], cupPx, REST_LEAN), lifted: false });
          const crowded = findCupRest({ at, scale }) > 1 || overlapDepth(boundsOf(cupHull), things[0]!) > 1;
          if (clear && !crowded) break;
          if (layout === "wide") {
            if (cupHit > 1 || crowded) insets.right += 22;
            if (bellHit > 1) insets.left += 22;
            if (houseHit > 0) insets.left += 16;
            if (keyHit > 0) insets.right += 12;
            if (houseHit > 0 || keyHit > 0) insets.top += 6;
          } else {
            // màn dọc: Annie nép vào giữa trước (có người lớn đứng cạnh thì chỉ nép một phần ba), chưa đủ mới nâng cả nhóm lên
            if (front && (crowded || Math.max(cupHit, bellHit) > 1) && inward > (shot.adult ? 0.7 : 0)) inward = Math.max(0, inward - 0.17);
            else if (crowded && front && share > TALL_SHARE.front * 0.95) share -= TALL_SHARE.front * 0.03;
            else if (crowded || Math.max(cupHit, bellHit) > 1) insets.bottom += 16;
            if (houseHit > 0 || keyHit > 0) insets.top += 16;
          }
          continue;
        }
        const blocks = [front ? hullOf(cornersOf(annieBox(at, scale * 0.94))) : annieHull, ...content];
        const a = boundsOf(annieHull);
        const annieX = a.x + a.w / 2;
        const onLeft = annieX <= W / 2 + 4;
        // chừa một dải bàn trước miệng cốc cho vũng sáng tan hết trước mép bàn
        const floor = usable - cupPx * 0.64;
        // màn dọc: cốc đứng cạnh Annie, phía còn trống, chừa chỗ cho cốc nhỏ ở giữa
        const beside = annieX + (onLeft ? 1 : -1) * (a.w / 2 + cupPx * 0.9);
        const cupWant: Pt = [shot.type === "home" ? W / 2 : front ? beside : annieX, shot.type === "aside" ? Math.min(floor, a.y + a.h + cupPx * 1.1) : floor];
        const c = findSpot(cupPx + GAP, area, cupWant, blocks);
        cupAt = c.at;
        const corner = (r: Rect, by = 4) => Math.max(...blocks.map((p) => overlapDepth(grow(r, by), p)));
        const hitHouse = cornerHouse ? corner(nearRects.house, upright ? HOUSE_GAP : 4) : 0;
        const hitKey = corner(nearRects.key);
        // cốc phải ở cạnh Annie để dây ngắn, không vắt ngang trước bài
        const cupBad = c.depth > 1 || (layout === "wide" && shot.type !== "home" && Math.abs(cupAt[0] - annieX) > a.w / 2 + cupPx * 1.15);
        if (!cupBad && hitHouse <= 0 && hitKey <= 0) break;
        if (layout === "wide") {
          if (cupBad) insets[onLeft ? "left" : "right"] += 22;
          if (hitHouse > 0) insets.left += 16;
          if (hitKey > 0) insets.right += 12;
          if (hitHouse > 0 || hitKey > 0) insets.top += 6;
        } else {
          if (cupBad) insets.bottom += 20;
          if (hitHouse > 0 || hitKey > 0) insets.top += 16;
        }
      }
      const pose = { position: rig.goal.position.clone(), pitch: st.pitch ?? 0.3, yaw: 0 };
      rig.aim(pose, snap || still);
      cupRect = boxAt(cupAt, cupPx);
      // đáy cốc ngả về phía cốc của Annie, nên dây đi thẳng ra sau chứ không vòng quanh cốc; trong bài làm thì một dáng duy nhất
      const nearX = shot.type === "aside" ? 1 : listening ? 0 : cupSide() * REST_X;
      const turned = !lesson && cupAt[0] < rig.toScreen(V(at.x + nearX * scale, at.y, at.z))[0] ? -1 : 1;
      const lean = shot.type === "home" ? 0.16 : turned * REST_LEAN; // màn chính nhìn từ trên cao, cốc nằm thẳng là đẹp nhất
      if (listening) {
        const px = cupPx * 1.3;
        const mouth: Pt = [clamp(cupAt[0], px / 2 + 16, W - px / 2 - 16), clamp(cupAt[1], 0, usable - px / 2 - 16)];
        const ground = seatCup(rig, cupAt[0], cupAt[1], cupPx, lean);
        cup = { ...liftCup(rig, mouth[0], mouth[1], px, rig.goal.position.distanceTo(ground.position) * 0.86), lifted: true };
        cupRect = boxAt(mouth, px);
      } else {
        cup = { ...seatCup(rig, cupAt[0], cupAt[1], cupPx, lean), lifted: false };
      }
      if (lesson) bell = seatOnDesk(rig, bellAt[0], bellAt[1], bellPx, 1.64, 0.6);
      bellRect = boxAt(bellAt, bellPx);
    }
    stand = { at, scale };
    // nghe: Annie cầm cốc ở tay gần cốc của bé, để dây không vắt ngang người
    (controls.annieCup.userData.grip as GripShape).side = listening && !closeUp ? cupSide() : 1;
    controls.seat(cup, bell);
    cupHull = outline(cup);
    tuckAway(closeUp);
    if (snap) controls.snap();

    // Annie chỉ di chuyển khi chỗ đứng thật sự đổi
    const spot = [...at.toArray(), st.annie.yaw, scale].map((n) => n.toFixed(3)).join();
    if (spot !== annieAt) {
      annieAt = spot;
      annie.moveTo(at, st.annie.yaw, scale, snap || still);
    }
    restAnnieCup();

    st.frame.getCenter(sunGoal).lerp(at, closeUp ? 0.9 : 0.35).setY(1.2);
    // cảnh dài (màn dọc) thì vệt nắng toả rộng theo, kẻo hàng vật gần bé nằm trong bóng tối
    spreadGoal = closeUp ? 0 : st.frame.getSize(V()).z / 2;
    near.setPools(boundsOf(annieHull), grow(cupRect, cupRect.w * 0.35));
    glowGoal = listening ? 1 : 0;
    framed = true;
    reportHotspots();
  }

  /** Khi máy quay ghé sát, món nào sẽ bị mép màn hình cắt dở thì thu lại, xong việc lại mọc ra. */
  const tucked = new Map<THREE.Object3D, { k: number; goal: number }>();
  function tuckAway(on: boolean) {
    if (!current) return;
    const feet = stand.at;
    for (const o of current.set.group.children) {
      let goal = 1;
      if (on) {
        const pts = screenPoints(o, rig);
        const r = pts.length ? boundsOf(pts) : null;
        const podium = Math.hypot(o.position.x - feet.x, o.position.z - feet.z) < 0.5; // bục dưới chân Annie thì luôn ở lại
        // món nằm hẳn ngoài khung cũng thu, kẻo lúc máy quay đang bay tới nó bị mép màn hình cắt dở
        if (r && !podium && (r.x < 4 || r.x + r.w > W - 4 || r.y + r.h > H - lip - 2 || overlapDepth(grow(cupRect, 8), hull(pts)) > 0)) goal = 0;
      }
      const t = tucked.get(o);
      if (t) t.goal = goal;
      else if (goal === 0) tucked.set(o, { k: still ? 0 : 1, goal });
    }
  }

  // ------------------------------------------------------------ vùng chạm

  function touchables(): DeskTouchable[] {
    return current?.set.touchables() ?? [];
  }

  function reportHotspots() {
    if (!current) return;
    const { shot } = current;
    const list: DeskHotspot[] = [];
    const add = (id: string, label: string, tap: DeskTap, r: Rect) => list.push({ id, label, tap, ...r });
    if (shot.type !== "aside") {
      add("key", LABEL.key, { on: "control", key: "key" }, nearRects.key);
      if (shot.type !== "home") add("home", LABEL.home, { on: "control", key: "home" }, nearRects.house);
      add("cup", LABEL.cup, { on: "control", key: "cup" }, cupRect);
      if (shot.type === "board" || shot.type === "show") add("bell", LABEL.bell, { on: "control", key: "bell" }, bellRect);
    }
    for (const x of touchables()) {
      if (!x.tap) continue;
      const pts = screenPoints(x.object, rig);
      if (pts.length) add(x.id, x.label, x.tap, boundsOf(pts));
    }
    if (shot.type !== "aside" && annieHull.length) {
      const a = boundsOf(annieHull);
      add("annie", LABEL.annie, { on: "annie" }, { x: a.x + a.w * 0.24, y: a.y, w: a.w * 0.52, h: a.h });
    }
    spots = tidyHotspots(list, { x: 0, y: 0, w: W, h: H - lip }).map((s) => ({ ...s, x: Math.round(s.x), y: Math.round(s.y), w: Math.floor(s.w), h: Math.floor(s.h) }));
    const key = JSON.stringify(spots);
    if (key === spotsKey) return;
    spotsKey = key;
    opts.onHotspots(spots);
  }

  const inside = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const raycaster = new THREE.Raycaster();

  function targetOf(id: string): Target | null {
    const t = controls.touch;
    if (id === "cup") return { id, tap: { on: "control", key: "cup" }, bounce: t.cup };
    if (id === "bell") return { id, tap: { on: "control", key: "bell" }, bounce: t.bell };
    if (id === "home") return { id, tap: { on: "control", key: "home" }, bounce: t.house };
    if (id === "key") return { id, tap: { on: "control", key: "key" }, bounce: t.key };
    if (id === "annie") return { id, tap: { on: "annie" }, bounce: annie.group };
    const x = touchables().find((o) => o.id === id);
    return x ? { id, tap: x.tap, bounce: x.object, onTouch: x.onTouch?.bind(x) } : null;
  }

  function pick(x: number, y: number): Target | null {
    if (!current || y > H - lip) return null;
    const { shot } = current;
    const controlsOn = shot.type !== "aside";
    if (controlsOn && inside(nearRects.key, x, y)) return targetOf("key");
    if (controlsOn && shot.type !== "home" && inside(nearRects.house, x, y)) return targetOf("home");
    // trúng đúng hình trước, rồi mới tới vùng chạm rộng hơn cho ngón tay bé
    const roots = new Map<THREE.Object3D, string>();
    for (const t of touchables()) roots.set(t.object, t.id);
    if (controlsOn) {
      roots.set(controls.cup, "cup");
      roots.set(controls.annieCup, "cup"); // cốc nhỏ của Annie cũng là cốc, kể cả lúc cô cầm
      roots.set(annie.group, "annie"); // chạm tay, chân Annie cũng là chạm Annie
    }
    if (controlsOn && controls.bell.visible) roots.set(controls.bell, "bell");
    raycaster.set(rig.live.position, rig.ray(x, y, rig.live).direction);
    raycaster.camera = rig.live;
    for (const hit of raycaster.intersectObjects([...roots.keys()], true)) {
      if (hit.object.userData.ghost) continue;
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
        const id = roots.get(o);
        if (id) return targetOf(id);
      }
    }
    const near = spots
      .filter((s) => inside(s, x, y))
      .sort((a, b) => Math.hypot(a.x + a.w / 2 - x, a.y + a.h / 2 - y) - Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y))[0];
    return near ? targetOf(near.id) : null;
  }

  function local(e: PointerEvent): Pt {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / Math.max(1, r.width)) * W, ((e.clientY - r.top) / Math.max(1, r.height)) * H];
  }

  function onDown(e: PointerEvent) {
    if (dead || e.button > 0) return;
    // Bé hay tì tay lên máy: ngón giữ lâu nhường cho cú chạm mới, và thôi được tính là chạm.
    if (press && (press.id === "key" || performance.now() - press.at < REST_MS)) return;
    const [x, y] = local(e);
    const hit = pick(x, y);
    if (!hit) {
      const near = spots.some((s) => inside({ x: s.x - NEAR_PX, y: s.y - NEAR_PX, w: s.w + NEAR_PX * 2, h: s.h + NEAR_PX * 2 }, x, y));
      press = spots.length && !near ? { id: EMPTY, tap: null, pointer: e.pointerId, at: performance.now(), x, y } : null;
      return;
    }
    // phản hồi nhìn thấy ngay ở khung hình kế tiếp
    if (hit.bounce) bounces.set(hit.bounce, performance.now());
    hit.onTouch?.();
    if (current?.shot.type === "home" && hit.bounce && hit.id !== "annie") {
      annie.lookAt(hit.bounce.getWorldPosition(V()).setY(1));
      glanceUntil = clock + 1.4;
    }
    press = { id: hit.id, tap: hit.tap, pointer: e.pointerId, at: performance.now(), x, y };
  }

  /** Chỉ chuột mới "rê" được; ngón tay thì đã có cú nhún lúc chạm. */
  function onMove(e: PointerEvent) {
    if (e.pointerType === "touch") return;
    hoverAt = local(e);
  }
  function onLeave() {
    hoverAt = null;
  }
  function hover(now: number) {
    // dò theo nhịp: cảnh có thể tự đổi dưới con trỏ đứng yên, mà dò từng khung thì nặng máy
    if (now < hoverDue) return;
    hoverDue = now + 90;
    if (!hoverAt && !hoverId) return;
    const hit = hoverAt ? pick(hoverAt[0], hoverAt[1]) : null;
    const target = hit && (hit.tap || hit.onTouch) ? hit : null;
    hoverId = target?.id ?? null;
    canvas.style.cursor = target ? "pointer" : "";
    controls.hovered = hoverId === "home" || hoverId === "key" ? hoverId : null;
    for (const l of lifted.values()) l.goal = 0;
    if (!target?.bounce || target.id === "annie") return; // Annie là người, không phồng lên như nút bấm
    const l = lifted.get(target.bounce);
    if (l) l.goal = 1;
    else lifted.set(target.bounce, { k: 0, goal: 1 });
  }

  function onUp(e: PointerEvent) {
    if (!press || press.pointer !== e.pointerId) return;
    const p = press;
    press = null;
    controls.keyHold = 0;
    if (p.id === "key") return; // chìa khoá báo khi giữ đủ một giây
    const [x, y] = local(e);
    if (Math.hypot(x - p.x, y - p.y) >= 80) return;
    if (p.id === EMPTY) opts.onEmptyTap?.();
    else if (p.tap) opts.onTap(p.tap);
  }

  function onCancel(e: PointerEvent) {
    if (press?.pointer !== e.pointerId) return;
    press = null;
    controls.keyHold = 0;
  }

  // ------------------------------------------------------------ vòng lặp

  /** Co giãn chỉ trong lúc vẽ rồi trả lại: bộ cảnh tự do đổi scale của nó mà không bị lõi đè lên. */
  const touched: { o: THREE.Object3D; s: THREE.Vector3; v: boolean }[] = [];
  function squash(o: THREE.Object3D, x: number, y: number, z: number) {
    touched.push({ o, s: o.scale.clone(), v: o.visible });
    // món chưa mọc hoặc đã thu hết thì khỏi vẽ, chứ đừng vẽ bé xíu
    if (Math.abs(x) < 0.02 && Math.abs(y) < 0.02) o.visible = false;
    o.scale.set(Math.max(1e-3, o.scale.x * x), Math.max(1e-3, o.scale.y * y), Math.max(1e-3, o.scale.z * z));
  }

  function growAndShrink(now: number, dt: number) {
    for (const [o, t] of tucked) {
      t.k = still ? t.goal : t.k + (t.goal - t.k) * (1 - Math.exp(-dt * 9));
      if (t.goal === 0 && t.k < 0.08) t.k = 0; // đừng để lại hạt vụn li ti trên bàn
      if (t.goal === 1 && t.k > 0.995) tucked.delete(o);
      else squash(o, t.k, t.k, t.k);
    }
    if (current && !still) {
      const kids = current.set.group.children;
      const step = Math.min(0.06, 0.42 / Math.max(1, kids.length));
      const age = clock - current.born;
      if (age < GROW_S + step * kids.length) {
        kids.forEach((o, i) => {
          const u = clamp((age - i * step) / GROW_S);
          const k = u <= 0 ? 0 : backOut(u);
          squash(o, k, k, k);
        });
      }
    }
    for (let i = leaving.length - 1; i >= 0; i--) {
      const l = leaving[i]!;
      const kids = l.set.group.children;
      const step = SHRINK_SPREAD / Math.max(1, kids.length);
      const age = clock - l.since;
      if (age > SHRINK_S + step * kids.length) {
        leaving.splice(i, 1);
        dropSet(l.set);
        continue;
      }
      kids.forEach((o, j) => {
        const u = clamp((age - j * step) / SHRINK_S);
        const k = 1 - u * u * (2.2 - 1.2 * u);
        squash(o, k, k, k);
      });
    }
    for (const [o, l] of lifted) {
      l.k = still ? l.goal : l.k + (l.goal - l.k) * (1 - Math.exp(-dt * 12));
      if (l.goal === 0 && l.k < 0.01) lifted.delete(o);
      else squash(o, 1 + 0.07 * l.k, 1 + 0.07 * l.k, 1 + 0.07 * l.k);
    }
    for (const [o, at] of bounces) {
      const u = (now - at) / BOUNCE_MS;
      if (u >= 1) {
        bounces.delete(o);
        continue;
      }
      // ấn lún xuống ngay, rồi nảy tắt dần
      const wave = Math.cos(u * 13) * (1 - u) * (1 - u) * ss(0, 0.04, u + 0.03);
      const amount = still ? 0.05 : 0.13;
      squash(o, 1 + amount * 0.7 * wave, 1 - amount * wave, 1 + amount * 0.7 * wave);
    }
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    last = now;
    quality.sample(gap);
    const dt = clamp(gap / 1000, 0, 0.05);
    clock += dt;
    const t = clock;
    if (press?.id === "key") {
      controls.keyHold = clamp((performance.now() - press.at) / HOLD_MS);
      if (controls.keyHold >= 1) {
        const tap = press.tap;
        press = null;
        controls.keyHold = 0;
        if (tap) opts.onTap(tap);
      }
    }
    if (glanceUntil && t > glanceUntil) {
      glanceUntil = 0;
      annie.lookAt(null);
    }
    current?.set.tick(t, dt);
    cheer.tick(dt);
    annie.update(t, dt);
    annie.group.updateWorldMatrix(true, true);
    settleAnnieCup(still ? 1 : 1 - Math.exp(-dt * 8));
    controls.tick(t, dt, still, H);
    rig.update(t, dt, still);
    spread += (spreadGoal - spread) * (still ? 1 : 1 - Math.exp(-dt * 5));
    room.aimSun(still ? sunGoal : sunAt.step(sunGoal, 0.5, dt), spread);
    // cả phòng bừng lên cùng bé
    glow += ((cheer.active ? 1 : glowGoal) - glow) * (still ? 1 : 1 - Math.exp(-dt * 3));
    room.setGlow(glow);
    near.setGlow(glow, still ? 0 : t);
    hover(performance.now());
    growAndShrink(performance.now(), dt);

    renderer.shadowMap.needsUpdate = frameNo++ % grade.shadowEvery === 0;
    renderer.info.reset();
    renderer.clear();
    renderer.render(room.scene, rig.live);
    renderer.clearDepth();
    renderer.render(near.scene, near.camera);
    if (loadMeter?.add(renderer.info.render.calls, renderer.info.render.triangles)) canvas.dataset.load = loadMeter.text();
    while (touched.length) {
      const { o, s, v } = touched.pop()!;
      o.scale.copy(s);
      o.visible = v;
    }
  }

  function start() {
    if (raf || dead) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  // ------------------------------------------------------------ máy và cửa sổ

  function applyQuality(q: DeskQuality) {
    const sharper = q.pixelRatio !== grade.pixelRatio;
    grade = q;
    room.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    room.sun.shadow.map?.dispose();
    room.sun.shadow.map = null;
    if (!sharper) return;
    renderer.setPixelRatio(q.pixelRatio);
    renderer.setSize(W, H, false);
    near.resize(W, H, lip, q.pixelRatio);
  }

  function resize() {
    if (dead) return;
    const w = Math.round(canvas.clientWidth || window.innerWidth);
    const h = Math.round(canvas.clientHeight || window.innerHeight);
    if (w < 2 || h < 2 || (w === W && h === H)) return;
    W = w;
    H = h;
    lip = lipHeight(w, h);
    document.documentElement.style.setProperty("--desk-lip", `${lip}px`);
    document.documentElement.style.setProperty("--desk-groove", `${lipInset(w)}px`);
    quality.resize(w, h);
    grade = quality.current();
    renderer.setPixelRatio(grade.pixelRatio);
    renderer.setSize(w, h, false);
    near.resize(w, h, lip, grade.pixelRatio);
    nearRects = controls.layoutNear(w, h);
    controls.snap();
    const next = layoutOf(w, h);
    const turned = next !== layout;
    layout = next;
    if (!current) return;
    if (!turned) {
      frameScene(true);
      return;
    }
    // xoay máy: dựng lại cảnh theo bố cục mới, đúng chỗ bé đang làm; đoạn làm mẫu đã xong thì không diễn lại
    framed = false;
    const { shot } = current;
    dropSet(current.set);
    current.alive = false;
    current = null;
    annie.lookAt(null);
    annie.pointAt(null);
    annie.hold(null);
    wanted ??= shot.type === "board" && shot.cue !== pendingCue ? { ...shot, cue: null } : shot;
    void settle();
  }

  const onVisibility = () => (document.hidden ? stop() : start());
  const onLost = (e: Event) => {
    e.preventDefault();
    if (dead) return;
    stop();
    opts.onLost();
  };
  const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
  watch?.observe(canvas);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("webglcontextlost", onLost);
  document.addEventListener("visibilitychange", onVisibility);
  sunAt.set(sunGoal);
  resize();
  if (!document.hidden) start();

  // ------------------------------------------------------------ tay cầm cho React

  const handle: DeskHandle & { info: THREE.WebGLInfo } = {
    info: renderer.info,
    show,
    setAnnie: (state: AnnieState) => annie.setState(state),
    setCup(mode: CupMode, level = 0) {
      const changed = mode !== controls.cupMode;
      controls.setCup(mode, level);
      if (!changed) return;
      syncHands();
      frameScene(false);
    },
    play(action, slow, onEnd) {
      const id = ++playId;
      playing = action !== null;
      syncHands();
      annie.play(action, slow, () => {
        if (id === playId) {
          playing = false;
          syncHands();
        }
        onEnd();
      });
    },
    ringBell: () => controls.ringBell(),
    answer(index, correct) {
      const at = current?.set.answer?.(index, correct);
      // giảm chuyển động: vòng và khối sai vẫn biến mất, Annie vẫn vui, chỉ không bắn pháo
      if (at && !still) cheer.burst(at);
    },
    setStill(on) {
      if (still === on) return;
      still = on;
      annie.setStill(on);
      frameScene(on);
    },
    resize,
    dispose() {
      if (dead) return;
      dead = true;
      stop();
      watch?.disconnect();
      cheer.dispose();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("webglcontextlost", onLost);
      document.removeEventListener("visibilitychange", onVisibility);
      document.documentElement.style.removeProperty("--desk-lip");
      document.documentElement.style.removeProperty("--desk-groove");
      annie.hold(null);
      while (leaving.length) dropSet(leaving.pop()!.set);
      if (current) dropSet(current.set);
      current = null;
      annie.dispose();
      controls.dispose();
      near.dispose();
      room.dispose();
      releaseShared();
      renderer.dispose();
    },
  };
  return handle;
};
