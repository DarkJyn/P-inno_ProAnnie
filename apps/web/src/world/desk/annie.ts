/**
 * Annie trên bàn học: tóc bob nâu hai búi, kẹp sao, áo len xanh có sao, váy vàng, giày đỏ.
 * Gốc toạ độ của `group` ở đế giày, cao khoảng 4,65 đơn vị khi scale = 1, mặt nhìn về +z.
 * Cả thân là một lưới có xương (áo liền tay), đầu, tóc, nét mặt là ba lưới: 5 lệnh vẽ, 3 lệnh bóng.
 */
import * as THREE from "three";
import type { AnnieAction } from "@proannie/contracts";
import type { AnnieState } from "@proannie/edukit";
import type { DeskAnnie } from "./set";
import { ACTION_MS, SLOW, poseFor, wristsOf, type Point, type Pose } from "./annieMoves";
import { act, blink, type Acting } from "./annieParts/acting";
import { ARM, ARM_DIR, ARM_JOINTS, BONE, BONE_COUNT, CHEST_Y, LEG, SHOULDER, bodyGeometry, gripGeometry, gripReach, type GripShape } from "./annieParts/bodyShape";
import { faceMaterial, NEUTRAL, type Expression } from "./annieParts/face";
import { faceGeometry, hairGeometry, headGeometry, helmetGeometry } from "./annieParts/headShape";
import { clamp, mix, smooth } from "./annieParts/sdf";
import { thinShadows } from "./kit";
import { COLORS, hairDepthMaterial, paint, toyMaterial, type ToyUniforms } from "./annieParts/toy";

/** Điểm xoay của cổ và tâm đầu so với cổ. */
const NECK_Y = 2.2;
const HEAD_UP = 0.86;
const HEAD_Y = NECK_Y + HEAD_UP;
const BALL_R = 0.34;
const GREET_S = 2.6;
/** Giương vật cao (lá sen): cổ tay phải đứng yên ở đây, vui mấy cũng chỉ nhún nhẹ, để tán lá không vọt khỏi màn hình. */
const HOLD_UP = { x: 0.92, y: 1.72, z: 0.62 };
export const HELD_HOP = 0.08;
/** Gốc của vật đang giương so với đế giày (cỡ 1), để lõi chừa chỗ cho máy quay. */
export const HELD_AT = new THREE.Vector3(HOLD_UP.x + 0.08, HOLD_UP.y + 0.1, HOLD_UP.z + 0.17);

type Spring = { x: number; v: number };
const spring = (s: Spring, goal: number, k: number, c: number, dt: number) => {
  // chia nhỏ bước để lò xo không nổ khi máy giật khung
  const n = Math.max(1, Math.ceil(dt / 0.012));
  for (let i = 0; i < n; i++) {
    s.v += (k * (goal - s.x) - c * s.v) * (dt / n);
    s.x += s.v * (dt / n);
  }
  return s.x;
};

export function createDeskAnnie(): DeskAnnie {
  const group = new THREE.Group();
  group.name = "annie";
  const uniforms: ToyUniforms = { uSway: { value: new THREE.Vector2() }, uBun: { value: new THREE.Vector2() } };
  const trash: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T): T => (trash.push(x), x);

  // ---------------------------------------------------------------- khung: bàn → nhún/xoay → xương
  /** Không nhún, không xoay: giữ bóng chạm bàn và quả bóng. */
  const base = new THREE.Group();
  const rig = new THREE.Group();
  group.add(base);
  base.add(rig);

  const bones = Array.from({ length: BONE_COUNT }, () => new THREE.Bone());
  const bone = (i: number) => bones[i]!;
  const root = bone(BONE.root), chest = bone(BONE.chest), skirt = bone(BONE.skirt);
  rig.add(root);
  root.position.y = LEG.hip;
  chest.position.y = CHEST_Y - LEG.hip;
  skirt.position.y = 1.15 - LEG.hip;
  root.add(chest, skirt);
  const legs = ([-1, 1] as const).map((side) => {
    const hip = bone(side < 0 ? BONE.legL : BONE.legR), knee = bone((side < 0 ? BONE.legL : BONE.legR) + 1);
    hip.position.set(side * LEG.x, LEG.hip, 0);
    knee.position.y = LEG.knee - LEG.hip;
    rig.add(hip);
    hip.add(knee);
    return { side, hip, knee };
  });
  const arms = ([-1, 1] as const).map((side) => {
    const first = side < 0 ? BONE.armL : BONE.armR;
    const dir = new THREE.Vector3(ARM_DIR.x * side, ARM_DIR.y, ARM_DIR.z);
    // hệ toạ độ của ngực
    const shoulder = new THREE.Vector3(SHOULDER.x * side, SHOULDER.y - CHEST_Y, SHOULDER.z);
    const half = bone(first);
    half.position.copy(shoulder);
    const joints = Array.from({ length: ARM_JOINTS + 1 }, (_, i) => {
      const b = bone(first + 1 + i);
      b.position.copy(shoulder).addScaledVector(dir, (ARM * i) / ARM_JOINTS);
      return b;
    });
    chest.add(half, ...joints);
    return { side, dir, shoulder, half, joints, wrist: new THREE.Vector3(side * 0.87, 1.13, 0.27), tip: dir.clone() };
  });

  const mitts = [bone(BONE.mittL), bone(BONE.mittR)] as const;
  mitts.forEach((m, i) => arms[i]!.joints[ARM_JOINTS]!.add(m));

  const body = new THREE.SkinnedMesh(
    own(bodyGeometry()),
    own(toyMaterial("body", uniforms, { shoulder: SHOULDER, dir: ARM_DIR })),
  );
  rig.add(body);
  group.updateMatrixWorld(true);
  const skeleton = own(new THREE.Skeleton(bones));
  body.bind(skeleton);

  // ---------------------------------------------------------------- đầu
  const neck = new THREE.Group();
  neck.position.y = NECK_Y - CHEST_Y;
  chest.add(neck);
  const head = new THREE.Group();
  head.position.y = HEAD_UP;
  neck.add(head);
  const headMesh = new THREE.Mesh(own(headGeometry()), own(toyMaterial("head", uniforms)));
  const hair = new THREE.Mesh(own(hairGeometry()), own(toyMaterial("hair", uniforms)));
  hair.customDepthMaterial = own(hairDepthMaterial(uniforms));
  const paintFace = faceMaterial();
  const face = new THREE.Mesh(own(faceGeometry()), own(paintFace.material));
  face.renderOrder = 2;
  head.add(headMesh, hair, face);
  for (const m of [body, headMesh, hair]) m.castShadow = m.receiveShadow = true;
  face.receiveShadow = true;
  // lưới có xương và tóc đung đưa: hộp bao tính sẵn không còn đúng
  body.frustumCulled = hair.frustumCulled = false;

  const blobShadow = new THREE.Mesh(own(contactGeometry()), own(new THREE.MeshBasicMaterial({
    color: 0x3a1c10, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  })));
  blobShadow.position.y = 0.012;
  blobShadow.renderOrder = 1;
  base.add(blobShadow);

  // đồ dùng khi làm mẫu, chỉ nặn khi cần
  let ball: THREE.Mesh | null = null;
  let helmet: THREE.Mesh | null = null;
  const needBall = () => {
    if (!ball) {
      ball = new THREE.Mesh(own(ballGeometry()), headMesh.material);
      ball.castShadow = ball.receiveShadow = true;
      base.add(ball);
    }
    return ball;
  };
  const needHelmet = () => {
    if (!helmet) {
      helmet = new THREE.Mesh(own(helmetGeometry()), headMesh.material);
      helmet.castShadow = helmet.receiveShadow = true;
      head.add(helmet);
    }
    return helmet;
  };

  thinShadows(group);

  const grip = new THREE.Group();
  chest.add(grip);
  let held: THREE.Object3D | null = null;
  /** Vật đang cầm có thân tròn (`userData.grip`): bàn tay thường được thay bằng bàn tay nặn ôm đúng thân đó. */
  let cup: GripShape | null = null;
  let fist: THREE.Mesh | null = null;
  function wrapHand(o: THREE.Object3D | null) {
    cup = (o?.userData.grip as GripShape | undefined) ?? null;
    if (cup && !fist) {
      fist = new THREE.Mesh(own(gripGeometry(cup)), headMesh.material);
      fist.castShadow = fist.receiveShadow = true;
      grip.add(fist);
    }
    if (fist) fist.visible = !!cup;
  }
  /** Tay đang cầm vật: 1 = phía +x. Chỉ cốc mới đổi sang tay kia được. */
  const handSide = () => cup?.side ?? 1;

  // ---------------------------------------------------------------- trạng thái
  let state: AnnieState = "idle";
  let since = 0;
  let clock = 0;
  let greetUntil = GREET_S;
  let still = false;
  let fresh = true;
  let disposed = false;
  let look: THREE.Vector3 | null = null;
  let point: THREE.Vector3 | null = null;
  let move: { action: AnnieAction; ms: number; at: number; onEnd: (() => void) | null } | null = null;
  let helmetOn = false;
  let trip: { from: THREE.Vector3; to: THREE.Vector3; yaw0: number; yaw1: number; s0: number; s1: number; u: number; dur: number; h: number } | null = null;

  const cur = { pitch: 0, yaw: 0, tilt: 0, lean: 0, sway: 0, hop: 0, turn: 0, hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, splayL: 0, splayR: 0 };
  const expr: Expression = { ...NEUTRAL };
  const squash: Spring = { x: 0, v: 0 };
  const swayX: Spring = { x: 0, v: 0 }, swayZ: Spring = { x: 0, v: 0 }, bunX: Spring = { x: 0, v: 0 }, bunY: Spring = { x: 0, v: 0 };
  const skirtX: Spring = { x: 0, v: 0 }, skirtZ: Spring = { x: 0, v: 0 };
  const last = { yaw: 0, tilt: 0, pitch: 0, hop: 0, px: 0, pz: 0, turn: 0 };

  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  /** Điểm thế giới → hệ "đế giày" gắn với ngực (cùng hệ với cổ tay). */
  const toChest = (p: THREE.Vector3, out: THREE.Vector3) => {
    chest.worldToLocal(out.copy(p));
    out.y += CHEST_Y;
    return out;
  };

  const bend = armSolver();
  function placeArm(a: (typeof arms)[number]) {
    bend(a.side, a.shoulder, tmp.copy(a.wrist).setY(a.wrist.y - CHEST_Y), a.joints, a.dir, a.tip);
    a.half.quaternion.identity().slerp(a.joints[0]!.quaternion, 0.5);
  }

  const gx = new THREE.Vector3(), gy = new THREE.Vector3(), gz = new THREE.Vector3(), basis = new THREE.Matrix4();
  /** Hướng cốc khi nắm (hệ ngực): gy = trục cốc về phía miệng, gx = từ cổ tay sang cốc, gz = mặt có ngón cái. */
  function aimCup(toward: THREE.Vector3) {
    const h = handSide();
    if (state === "listening") gy.set(-0.8 * h, 0.52, -0.3).normalize().applyEuler(neck.rotation);
    else gy.set(0.05 * h, 1, 0.1).normalize();
    gx.copy(toward).addScaledVector(gy, -toward.dot(gy)).normalize();
    gz.crossVectors(gx, gy);
  }

  /** Nghe: cốc áp vào tai trước, rồi mới tìm chỗ cho cổ tay. */
  function reachEar(goal: Acting) {
    if (!cup || state !== "listening") return;
    const h = handSide();
    aimCup(tmp.set(0.35 * h, 1, 0.12));
    tmp.set(1.17 * h, -0.36 + HEAD_UP, 0.24).applyEuler(neck.rotation);
    tmp.y += NECK_Y - CHEST_Y;
    tmp.addScaledVector(gy, -0.29).addScaledVector(gx, -gripReach(cup));
    goal[h > 0 ? "wristR" : "wristL"] = [tmp.x, tmp.y + CHEST_Y, tmp.z];
  }

  function placeGrip() {
    if (!held) return;
    const h = handSide();
    const a = arms[h > 0 ? 1 : 0]!;
    grip.position.copy(a.joints[ARM_JOINTS]!.position);
    if (cup) {
      aimCup(state === "listening" ? tmp.set(0.35 * h, 1, 0.12) : tmp.set(0.4 * h, 0, 0).add(a.tip));
      grip.position.addScaledVector(gx, gripReach(cup));
      grip.quaternion.setFromRotationMatrix(basis.makeBasis(gx, gy, gz));
      return;
    }
    grip.position.addScaledVector(a.tip, 0.17);
    grip.position.z += 0.07;
    grip.quaternion.identity();
  }

  function travel(dt: number) {
    if (!trip) return;
    trip.u = still ? 1 : Math.min(1, trip.u + dt / trip.dur);
    const { u } = trip;
    const air = smooth(0.14, 0.94, u);
    group.position.lerpVectors(trip.from, trip.to, air);
    const f = clamp((u - 0.14) / 0.8);
    group.position.y += trip.h * 4 * f * (1 - f);
    group.rotation.y = mix(trip.yaw0, trip.yaw1, air);
    group.scale.setScalar(mix(trip.s0, trip.s1, air));
    if (u < 0.14) squash.v -= dt * 26;
    if (u >= 1) {
      trip = null;
      squash.v -= still ? 0 : 1.7;
    }
  }

  function aim(goal: Acting) {
    let yaw = -group.rotation.y * 0.75, pitch = 0;
    if (look) {
      const p = toChest(look, tmp);
      p.y -= HEAD_Y;
      yaw = Math.atan2(p.x, Math.max(0.05, p.z));
      pitch = -Math.atan2(p.y, Math.hypot(p.x, p.z));
      goal.headYaw *= 0.4;
      if (state !== "thinking") {
        goal.face.lookX = clamp(yaw * 1.3, -0.95, 0.95);
        goal.face.lookY = clamp(-pitch * 1.4, -0.8, 0.9);
      }
    }
    goal.headYaw += clamp(yaw * 0.72, -0.72, 0.72);
    goal.headPitch += clamp(pitch * 0.55, -0.32, 0.36);
    if (point) {
      const p = toChest(point, tmp);
      const right = held ? handSide() < 0 : p.x >= 0;
      const side = right ? 1 : -1;
      tmp2.set(side * SHOULDER.x, SHOULDER.y, 0);
      p.sub(tmp2);
      const far = p.length() || 1;
      p.multiplyScalar(clamp(far - 0.3, 0.45, ARM * 1.02) / far).add(tmp2);
      // không để tay xuyên thân hay mặt
      p.z = Math.max(p.z, 0.42 - 0.3 * Math.min(1, Math.abs(p.x)));
      goal[right ? "wristR" : "wristL"] = [p.x, p.y, p.z];
    }
  }

  function applyMove(goal: Acting, dt: number): Pose | null {
    if (!move) return null;
    move.at = Math.min(move.ms, move.at + dt * 1000);
    const done = move.at >= move.ms;
    // máy bật "giảm chuyển động": một tư thế tiêu biểu thay cho cả động tác
    const pose = poseFor(move.action, still && !done ? 0.62 : move.at / move.ms);
    if (move.action === "helmet") helmetOn = true;
    const live = !done || move.action === "sleep";
    if (live) {
      const w = wristsOf(pose);
      goal.wristL = w.L;
      goal.wristR = w.R;
      // xoay người để thấy rõ cú đá, nhưng mặt vẫn ngoảnh về phía bé
      goal.headYaw = goal.headYaw * 0.4 - pose.turn * 0.55;
      goal.headPitch = 0;
      goal.headTilt = pose.tilt;
      goal.lean = pose.lean;
      goal.hop = pose.hop;
      goal.sway = move.action === "sleep" ? 0 : pose.tilt * 0.6;
      actionFace(move.action, pose, goal);
    }
    if (done && move.onEnd) {
      const end = move.onEnd;
      move.onEnd = null;
      end();
    }
    return live ? pose : null;
  }

  const raised = (T: number): Point => [HOLD_UP.x, HOLD_UP.y + 0.02 * Math.sin(T * 2), HOLD_UP.z];

  function update(t: number, dtRaw: number) {
    if (disposed) return;
    const dt = clamp(dtRaw, 0, 0.1);
    clock += dt;
    since += dt;
    const T = still ? 1.1 : t;
    travel(dt);
    group.updateWorldMatrix(true, false);
    chest.updateWorldMatrix(true, false);

    const goal = act(state, T, { since, holding: !!held, greet: !still && state === "idle" && clock < greetUntil && !move && !point });
    if (handSide() < 0) mirror(goal);
    if (held && state !== "listening") goal[handSide() > 0 ? "wristR" : "wristL"] = cup ? [1.0 * handSide(), 1.6 + 0.02 * Math.sin(T * 2), 0.34] : raised(T);
    aim(goal);
    const pose = applyMove(goal, dt);
    if (held && !cup) {
      goal.wristR = raised(T);
      goal.hop = Math.min(goal.hop, HELD_HOP);
    }

    const snap = still || fresh;
    const k = snap ? 1 : 1 - Math.exp(-dt * (pose ? 16 : 8.5));
    const kHead = snap ? 1 : 1 - Math.exp(-dt * (pose ? 12 : 6.5));
    const kFace = snap ? 1 : 1 - Math.exp(-dt * 15);
    cur.pitch = mix(cur.pitch, goal.headPitch, kHead);
    cur.yaw = mix(cur.yaw, goal.headYaw, kHead);
    cur.tilt = mix(cur.tilt, goal.headTilt, kHead);
    cur.lean = mix(cur.lean, goal.lean, k);
    cur.sway = mix(cur.sway, goal.sway, k);
    cur.hop = mix(cur.hop, still ? 0 : goal.hop, snap ? 1 : 1 - Math.exp(-dt * 26));
    for (const n of ["turn", "hipL", "hipR", "kneeL", "kneeR", "splayL", "splayR"] as const) cur[n] = mix(cur[n], pose?.[n] ?? 0, k);
    for (const n of Object.keys(expr) as (keyof Expression)[]) expr[n] = mix(expr[n], goal.face[n], kFace);

    // ---- thân
    const breath = still ? 0 : Math.sin(T * 1.9);
    spring(squash, 0, 210, 13, dt);
    const sq = clamp(squash.x, -0.16, 0.12);
    rig.position.y = cur.hop;
    rig.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
    rig.rotation.set(cur.lean, cur.turn + cur.yaw * 0.16, 0);
    const planted = 1 - clamp(cur.hop * 8);
    root.position.x = cur.sway * 1.4 * planted;
    root.rotation.z = -cur.sway * 0.7;
    chest.rotation.set(0, cur.yaw * 0.12, cur.sway * 1.6);
    chest.scale.set(1 + 0.006 * breath, 1 + 0.011 * breath, 1 + 0.014 * breath);
    for (const l of legs) {
      const R = l.side > 0;
      l.hip.rotation.set(-(R ? cur.hipR : cur.hipL), 0, l.side * (R ? cur.splayR : cur.splayL));
      l.knee.rotation.x = R ? cur.kneeR : cur.kneeL;
    }
    neck.rotation.set(cur.pitch, cur.yaw * 0.8, cur.tilt, "YXZ");
    neck.position.y = NECK_Y - CHEST_Y + 0.008 * breath;

    reachEar(goal);
    for (const a of arms) {
      const w = a.side < 0 ? goal.wristL : goal.wristR;
      a.wrist.lerp(tmp.set(w[0], w[1], w[2]), k);
      placeArm(a);
    }
    mitts.forEach((m, i) => m.scale.setScalar(cup && (i ? 1 : -1) === handSide() ? 1e-3 : 1));
    if (fist) fist.scale.z = handSide(); // bàn tay kia là ảnh gương
    placeGrip();

    secondary(dt);

    // ---- nét mặt
    // vừa bắt đầu nghe thì mắt mở to nhìn bé, chưa chớp vội
    const lid = still || expr.joy > 0.5 || (state === "listening" && since < 1.5) ? 1 : blink(T);
    const shut = pose?.eyesShut ? 0 : 1;
    // mí khép theo đường cong lên như đang cười, nên khung hình nào của cú chớp cũng hiền
    const joy = shut ? mix(expr.joy, Math.max(expr.joy, 0.85), clamp((1 - lid) * 3)) : expr.joy;
    paintFace.set({ ...expr, joy, open: expr.open * lid * shut });

    // ---- đồ dùng
    if (pose?.ball) {
      const b = needBall();
      b.position.set(pose.ball.x + 0.12, BALL_R + pose.ball.y, pose.ball.z);
      b.rotation.set(0.35, 0, -pose.ball.x / BALL_R);
    }
    if (ball) ball.visible = !!pose?.ball;
    if (helmetOn) needHelmet().position.y = (pose?.helmet ?? 0) * 0.7;
    if (helmet) helmet.visible = helmetOn;

    // bóng chạm nhạt và nhỏ lại khi nhảy lên
    const air = cur.hop + (trip ? group.position.y - mix(trip.from.y, trip.to.y, trip.u) : 0) / group.scale.x;
    blobShadow.position.y = 0.012 - (air - cur.hop);
    blobShadow.scale.setScalar(1 - 0.35 * clamp(air));
    (blobShadow.material as THREE.MeshBasicMaterial).opacity = 1 - 0.75 * clamp(air * 1.2);
    fresh = false;
  }

  /** Tóc, búi tóc, váy trễ theo chuyển động của đầu và thân. */
  function secondary(dt: number) {
    if (still || fresh || dt <= 0) {
      for (const s of [swayX, swayZ, bunX, bunY, skirtX, skirtZ]) s.x = s.v = 0;
    } else {
      const s = group.scale.x || 1;
      const vx = clamp((group.position.x - last.px) / dt / s, -6, 6), vz = clamp((group.position.z - last.pz) / dt / s, -6, 6);
      const hopV = clamp((cur.hop - last.hop) / dt, -3, 3);
      const yawV = clamp((cur.yaw + cur.turn - last.yaw - last.turn) / dt, -6, 6), tiltV = clamp((cur.tilt - last.tilt) / dt, -6, 6), pitchV = clamp((cur.pitch - last.pitch) / dt, -6, 6);
      // đuôi tóc buông theo trọng lực khi nghiêng đầu, và trễ khi đầu quay
      spring(swayX, clamp(-0.16 * cur.tilt - 0.035 * yawV + 0.05 * tiltV - 0.02 * vx, -0.09, 0.09), 90, 9, dt);
      spring(swayZ, clamp(0.12 * cur.pitch + 0.04 * pitchV - 0.02 * vz + 0.015 * hopV, -0.07, 0.07), 90, 9, dt);
      spring(bunX, clamp(0.03 * tiltV - 0.02 * vx, -0.05, 0.05), 170, 9, dt);
      spring(bunY, clamp(-0.025 * hopV, -0.05, 0.05), 200, 9, dt);
      spring(skirtX, clamp(0.05 * vz, -0.2, 0.2), 80, 8, dt);
      spring(skirtZ, clamp(-0.05 * vx - 0.6 * cur.sway, -0.2, 0.2), 80, 8, dt);
    }
    uniforms.uSway.value.set(swayX.x, swayZ.x);
    uniforms.uBun.value.set(bunX.x, bunY.x);
    const flare = 1 + clamp(-0.05 * (cur.hop - last.hop) / Math.max(dt, 1e-3), -0.03, 0.09);
    skirt.rotation.set(skirtX.x + 0.12 * Math.max(0, cur.hipL, cur.hipR), 0, skirtZ.x);
    const f = mix(skirt.scale.x, flare, 0.2);
    skirt.scale.set(f, 1, f);
    Object.assign(last, { yaw: cur.yaw, tilt: cur.tilt, pitch: cur.pitch, hop: cur.hop, turn: cur.turn, px: group.position.x, pz: group.position.z });
  }

  // tư thế đầu tiên đúng ngay cả trước khi vòng lặp chạy
  update(0, 0);
  fresh = true;

  return {
    group,
    setState(s) {
      if (s === state) return;
      state = s;
      since = 0;
      if (s !== "idle") greetUntil = 0;
      if (s === "listening" && !still) squash.v += 0.5;
    },
    lookAt(p) {
      look = p ? p.clone() : null;
    },
    pointAt(p) {
      point = p ? p.clone() : null;
    },
    hold(o) {
      // lõi có thể đã mượn vật này sang chỗ khác: chỉ bỏ qua khi nó còn đúng trong tay
      if (held === o && (!o || o.parent === grip)) return;
      if (held) grip.remove(held);
      held = o;
      if (o) grip.add(o);
      wrapHand(o);
    },
    play(action, slow, onEnd) {
      if (action !== "helmet") helmetOn = false;
      move = action ? { action, ms: ACTION_MS[action] * (slow ? SLOW : 1), at: 0, onEnd } : null;
    },
    moveTo(p, yaw, scale, instant = false) {
      if (instant || still) {
        trip = null;
        group.position.copy(p);
        group.rotation.y = yaw;
        group.scale.setScalar(scale);
        Object.assign(last, { px: p.x, pz: p.z });
        return;
      }
      const goal = trip ? { p: trip.to, yaw: trip.yaw1, s: trip.s1 } : { p: group.position, yaw: group.rotation.y, s: group.scale.x };
      if (goal.p.distanceToSquared(p) < 1e-6 && Math.abs(goal.yaw - yaw) < 1e-4 && Math.abs(goal.s - scale) < 1e-4) return;
      const d = group.position.distanceTo(p) / scale;
      trip = {
        from: group.position.clone(), to: p.clone(), yaw0: group.rotation.y, yaw1: yaw, s0: group.scale.x, s1: scale,
        u: 0, dur: 0.5 + Math.min(0.45, d * 0.07), h: (0.35 + Math.min(1.1, d * 0.16)) * scale,
      };
    },
    setStill(v) {
      still = v;
    },
    update,
    dispose() {
      if (disposed) return;
      disposed = true;
      move = null;
      if (held) grip.remove(held);
      held = null;
      group.removeFromParent();
      trash.forEach((x) => x.dispose());
    },
  };
}

/** Lật tư thế sang phía bên kia, để tay trái cũng áp cốc lên tai được. */
function mirror(a: Acting) {
  const flip = ([x, y, z]: Point): Point => [-x, y, z];
  [a.wristL, a.wristR] = [flip(a.wristR), flip(a.wristL)];
  [a.face.browL, a.face.browR] = [a.face.browR, a.face.browL];
  a.headTilt *= -1;
  a.headYaw *= -1;
  a.sway *= -1;
  a.face.lookX *= -1;
  a.face.mouthX *= -1;
}

function actionFace(action: AnnieAction, pose: Pose, goal: Acting) {
  const f = goal.face;
  const set = (e: Partial<Expression>) => Object.assign(f, NEUTRAL, e);
  switch (action) {
    case "balance":
      set({ mouthX: 0.03, mouthW: 0.07, mouthOpen: 0.03, round: 0.6, smile: 0.03, browL: 0.03, browR: 0.045, lookY: -0.3 });
      break;
    case "kick":
      set({ mouthW: 0.14, mouthOpen: 0.15, teeth: 1, smile: 0.06, cheek: 0.3, browL: 0.03, browR: 0.03, lookY: -0.45 });
      break;
    case "helmet":
      set({ lookY: pose.helmet ? 0.8 : 0, mouthW: 0.13, mouthOpen: pose.helmet ? 0.05 : 0.17, teeth: pose.helmet ? 0 : 1, cheek: 0.25, smile: 0.07 });
      break;
    case "brake":
      set({ mouthW: 0.12, mouthOpen: 0, smile: 0.05, browL: -0.012, browR: -0.012, browTilt: -0.12 });
      break;
    case "cheer":
      set({ open: 0, joy: 1, cheek: 0.6, mouthOpen: 0.245, mouthW: 0.185, smile: 0.075, teeth: 1, browL: 0.055, browR: 0.055, blush: 1.15 });
      break;
    case "wait":
      set({ mouthW: 0.09, mouthOpen: 0.02, round: 0.4, smile: 0.03, browL: 0.05, browR: 0.05, browTilt: 0.25 });
      break;
    case "sleep":
      set({ mouthW: 0.05, mouthOpen: 0.045, round: 1, smile: 0.02, browL: 0.01, browR: 0.01, browTilt: 0.25, blush: 0.95 });
      break;
  }
}

/**
 * Cánh tay mềm: đường cong bậc hai từ vai tới cổ tay, độ cong tự chỉnh để chiều dài không đổi.
 * Trả về vị trí và hướng của từng đốt (hệ ngực).
 */
function armSolver() {
  const P1 = new THREE.Vector3(), W = new THREE.Vector3(), chord = new THREE.Vector3(), pole = new THREE.Vector3();
  const p = new THREE.Vector3(), q = new THREE.Vector3(), tan = new THREE.Vector3();
  const N = 16;
  const lens = new Float32Array(N + 1);
  const at = (S: THREE.Vector3, u: number, out: THREE.Vector3) => {
    const w = 1 - u;
    return out.set(
      w * w * S.x + 2 * w * u * P1.x + u * u * W.x,
      w * w * S.y + 2 * w * u * P1.y + u * u * W.y,
      w * w * S.z + 2 * w * u * P1.z + u * u * W.z,
    );
  };
  const measure = (S: THREE.Vector3) => {
    let sum = 0;
    p.copy(S);
    for (let i = 1; i <= N; i++) {
      at(S, i / N, q);
      sum += q.distanceTo(p);
      lens[i] = sum;
      p.copy(q);
    }
    return sum;
  };
  return (side: number, S: THREE.Vector3, target: THREE.Vector3, joints: THREE.Bone[], bind: THREE.Vector3, tip: THREE.Vector3) => {
    chord.subVectors(target, S);
    const d = clamp(chord.length(), 0.2, ARM * 1.12);
    chord.normalize();
    W.copy(S).addScaledVector(chord, d);
    // khuỷu tay chùng xuống và hơi ra ngoài
    pole.set(side * 0.55, -0.75, -0.3);
    pole.addScaledVector(chord, -pole.dot(chord));
    if (pole.lengthSq() < 0.02) pole.set(side, 0, 0).addScaledVector(chord, -side * chord.x);
    pole.normalize();
    let lo = 0, hi = 1.1;
    for (let i = 0; i < 12; i++) {
      const h = (lo + hi) / 2;
      P1.copy(S).addScaledVector(chord, d / 2).addScaledVector(pole, h);
      if (measure(S) < ARM) lo = h;
      else hi = h;
    }
    const total = lens[N]!;
    joints.forEach((b, i) => {
      const want = (total * i) / (joints.length - 1);
      let s = 1;
      while (s < N && lens[s]! < want) s++;
      const a = lens[s - 1]!, c = lens[s]!;
      const u = (s - 1 + clamp((want - a) / Math.max(1e-6, c - a))) / N;
      at(S, u, b.position);
      tan.subVectors(P1, S).multiplyScalar(1 - u).addScaledVector(p.subVectors(W, P1), u).normalize();
      b.quaternion.setFromUnitVectors(bind, tan);
    });
    tip.copy(tan);
  };
}

/** Bóng chạm bàn: đĩa mờ dần bằng độ trong suốt ở đỉnh, không cần ảnh. */
function contactGeometry(): THREE.BufferGeometry {
  const RINGS = 9, SEG = 36;
  const pos: number[] = [0, 0, 0.06], col: number[] = [1, 1, 1, 0.62], idx: number[] = [];
  for (let r = 1; r <= RINGS; r++) for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2, k = r / RINGS;
    pos.push(Math.cos(a) * k * 1.0, 0, -Math.sin(a) * k * 0.78 + 0.06);
    col.push(1, 1, 1, 0.62 * Math.pow(1 - smooth(0, 1, k), 1.25));
  }
  for (let i = 0; i < SEG; i++) idx.push(0, 1 + i, 1 + ((i + 1) % SEG));
  for (let r = 0; r + 1 < RINGS; r++) for (let i = 0; i < SEG; i++) {
    const a = 1 + r * SEG + i, b = 1 + r * SEG + ((i + 1) % SEG);
    idx.push(a, a + SEG, b, b, a + SEG, b + SEG);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

/** Bóng nhựa sáu múi; mép màu trùng cạnh tam giác nên luôn sắc. */
function ballGeometry(): THREE.BufferGeometry {
  const seg = 36;
  const g = new THREE.SphereGeometry(BALL_R, seg, 20).toNonIndexed();
  g.setIndex([...Array(g.getAttribute("position").count).keys()]);
  const palette = [COLORS.cream, COLORS.coral, COLORS.cream, COLORS.blue, COLORS.cream, COLORS.mustard].map((c) => new THREE.Color(c));
  paint(g, COLORS.cream, { rough: 0.32 });
  const p = g.getAttribute("position"), c = g.getAttribute("color");
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const k = palette[Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 6) % 6]!;
    for (let j = 0; j < 3; j++) c.setXYZ(i + j, k.r, k.g, k.b);
  }
  return g;
}
