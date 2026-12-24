/**
 * Bài vẽ: sổ to dựng trên giá, nét cũ là chì mềm, nét mới do cây sáp thật vẽ ra từng nét một.
 * Vẽ xong cây sáp về nằm trên thanh đỡ để bé thấy trọn nét mới. Sang bước sau thì lật trang.
 */
import * as THREE from "three";
import type { HowtoGuide } from "@/howto/schema";
import { V, contact, disposeTree, mix, ss } from "../kit";
import type { DeskSet, DeskSetContext, DeskTouchable } from "../set";
import type { DeskShot } from "../types";
import { DemoClock, STILL_MS, planDrawing, type DrawPlan } from "./demo";
import { InkPage, paperMap } from "./inkPage";
import { BOARD_PLANS, CRAYON, GlowDot, crayonStick, disposeMaterials, grownUpHand, holesFor, makeMaterials, sketchbook } from "./props";
import { boundsOfGuide, pointAt, strokesFor, type InkStroke } from "./strokes";

type BoardShot = Extract<DeskShot, { type: "board" }>;

/** Đơn vị thế giới mỗi giây: đủ chậm để bé nhìn theo mũi bút. */
const REACH = 2.5;
const TURN_MS = 1150;
/** Thân bút ngả về phía Annie và phía bé để che ít nét nhất. */
const HOLD = V(0.62, 0.5, 0.82).normalize();
const UP = V(0, 1, 0);

const easeStroke = (u: number) => mix(u, ss(0, 1, u), 0.6);

export function createDrawing(shot: BoardShot, ctx: DeskSetContext): DeskSet {
  const plan = BOARD_PLANS[ctx.layout];
  const [W, H] = plan.page;
  const m = makeMaterials();
  const group = new THREE.Group();
  const easel = new THREE.Group();
  easel.position.set(plan.book.x, 0, plan.book.z);
  group.add(easel);
  const book = sketchbook(m, W, H, plan.book.legs);
  easel.add(book.group);

  const map = paperMap(W, H, holesFor(W));
  const pages = [0, 1].map(() => {
    const p = new InkPage(W, H, map);
    p.mesh.position.copy(book.hang);
    book.board.add(p.mesh);
    return p;
  }) as [InkPage, InkPage];
  /** Trang đang xem, và trang nằm chờ bên dưới / vừa lật đi. */
  let [page, spare] = pages;

  const stick = crayonStick(m);
  book.board.add(stick);
  const dot = new GlowDot();
  book.board.add(dot.group);

  // chỗ nghỉ của bút: rãnh trên thanh đỡ, mũi quay về phía trang
  const restAt = V(W / 2 - CRAYON.length - 0.1, 0.13, 0.33);
  const restTurn = new THREE.Quaternion().setFromUnitVectors(UP, V(1, 0.012, 0).normalize());
  const holdTurn = new THREE.Quaternion().setFromUnitVectors(UP, HOLD);

  let hand: THREE.Group | null = null;
  let reach = 0;
  function setAdult(on: boolean) {
    if (on && !hand) {
      hand = new THREE.Group();
      hand.position.set(plan.book.x - W * 0.28, 0, plan.book.z + 6);
      const palm = grownUpHand(m, ctx.layout === "wide" ? 8 : 20);
      palm.position.set(0, 0, -4.35);
      hand.add(palm);
      contact(palm, [[0.1, -0.2, 0.95, 1.2, 0.6], [0, 1.6, 0.8, 1.2, 0.4]]);
      group.add(hand);
    }
    if (hand) hand.userData.on = on;
  }

  let guide: HowtoGuide = shot.guide;
  let state = shot;
  let fresh: InkStroke[] = [];
  let ink = 0;
  let timeline: DrawPlan | null = null;
  let turnFor = 0;
  const clock = new DemoClock((cue) => {
    settle();
    ctx.onDemoEnd(cue);
  });

  const allInk = () => fresh.reduce((n, s) => n + s.length * page.unit, 0);

  function load(target: InkPage, s: BoardShot) {
    target.fit(boundsOfGuide(s.guide), 0.55, 0.72);
    const { old, fresh: next } = strokesFor(s.guide, s.from, s.to);
    target.setStrokes(old, next);
    return next;
  }

  /** Hiện kết quả của bước: nét mới đủ, bút nằm nghỉ. */
  function settle() {
    timeline = null;
    ink = allInk();
    page.setDrawn(ink);
    finishTurn();
  }

  function finishTurn() {
    turnFor = 0;
    page.bend(0);
    spare.bend(0);
    spare.mesh.visible = false;
    spare.mesh.castShadow = false;
    page.mesh.position.z = book.hang.z;
  }

  function startDemo(cue: number) {
    if (ctx.still) {
      settle();
      clock.start(cue, STILL_MS);
      return;
    }
    ink = 0;
    page.setDrawn(0);
    timeline = planDrawing(fresh.map((s) => s.length * page.unit), REACH, state.slow, turnFor);
    clock.start(cue, timeline.total);
  }

  const drawable = (g: HowtoGuide) => g.steps.length > 0 && g.parts.length > 0;
  if (drawable(guide)) fresh = load(page, shot);
  finishTurn();
  settle();
  setAdult(shot.adult);
  if (shot.cue !== null) startDemo(shot.cue);

  // ---------------------------------------------------------------- mỗi khung hình

  const tip = V();
  const from = V();
  const away = V();
  const turn = new THREE.Quaternion();
  const world = V();
  let resting = 1;

  /** Đặt bút theo thời điểm `ms`; trả độ sáng của chấm bắt đầu. */
  function placeStick(ms: number): number {
    const tl = timeline;
    if (!tl || !tl.beats.length) {
      stick.position.copy(restAt);
      stick.quaternion.copy(restTurn);
      resting = 1;
      return 0;
    }
    const inPage = (s: InkStroke, length: number, z: number, out: THREE.Vector3) => {
      page.place(pointAt(s, length / page.unit), z, out);
      return out.add(book.hang);
    };
    let i = tl.beats.findIndex((b) => ms < b.start + b.dur);
    if (i < 0) i = tl.beats.length - 1;
    const b = tl.beats[i]!;
    const s = fresh[i]!;
    let run = 0;
    for (let k = 0; k < i; k++) run += tl.beats[k]!.length;
    let glow = 0;

    if (ms < b.start) {
      // nhấc bút bay tới chỗ bắt đầu nét kế tiếp
      inPage(s, 0, 0.02, away);
      const first = i === 0;
      const t0 = first ? tl.lead - 900 : tl.beats[i - 1]!.start + tl.beats[i - 1]!.dur;
      const u = ss(0, 0.86, (ms - t0) / (b.start - t0));
      if (first) from.copy(restAt);
      else inPage(fresh[i - 1]!, tl.beats[i - 1]!.length, 0.02, from);
      tip.lerpVectors(from, away, u);
      tip.z += (first ? 0.75 : 0.42) * Math.sin(Math.PI * u);
      resting = first ? 1 - ss(0, 0.75, u) : 0;
      glow = ss(0.05, 0.35, (ms - t0) / (b.start - t0));
      ink = run;
    } else if (ms <= b.start + b.dur) {
      const done = easeStroke((ms - b.start) / b.dur) * b.length;
      inPage(s, done, 0.012, tip);
      resting = 0;
      ink = run + done;
      glow = 1 - ss(0.55, 0.95, (ms - b.start) / b.dur) * (tl.beats.length > 1 ? 1 : 0.0) - ss(0.85, 1, (ms - b.start) / b.dur);
    } else {
      // rời giấy, về nằm trên thanh đỡ
      inPage(s, b.length, 0.012, from);
      const u = ss(0, 1, (ms - tl.done) / (tl.total - tl.done - 120));
      tip.lerpVectors(from, restAt, u);
      tip.z += 0.85 * Math.sin(Math.PI * u);
      resting = ss(0.25, 1, u);
      ink = run + b.length;
    }
    page.setDrawn(ink);
    stick.position.copy(tip);
    turn.copy(holdTurn).slerp(restTurn, resting);
    stick.quaternion.copy(turn);
    // chấm nằm ở đầu nét đang vẽ
    inPage(s, 0, 0.016, dot.group.position);
    return Math.max(0, glow);
  }

  function tick(t: number, dt: number) {
    const ms = clock.elapsed();
    if (turnFor > 0) {
      const u = timeline ? ms / turnFor : 1;
      if (u >= 1) finishTurn();
      else {
        spare.bend(ss(0, 1, u));
        spare.mesh.visible = true;
      }
    }
    const glow = placeStick(timeline ? ms : 0);
    dot.tick(glow, t, dt, ctx.still);

    if (timeline && turnFor <= ms) {
      stick.getWorldPosition(world);
      ctx.annie.lookAt(world);
      ctx.annie.pointAt(resting < 0.5 ? world : null);
    } else if (!timeline) {
      ctx.annie.pointAt(null);
      if (state.turn === "child") ctx.annie.lookAt(null);
      else ctx.annie.lookAt(book.board.localToWorld(world.set(0, H * 0.5, 0)));
    }
    if (hand) {
      const goal = hand.userData.on ? 1 : 0;
      reach = ctx.still ? goal : reach + (goal - reach) * (1 - Math.exp(-dt * 4));
      hand.visible = reach > 0.01;
      hand.children[0]!.position.z = mix(1.5, -4.35, reach);
      if (!ctx.still) hand.children[0]!.position.y = 0.012 * Math.sin(t * 1.6);
    }
  }

  function update(next: DeskShot): boolean {
    if (next.type !== "board" || !drawable(next.guide) || next.guide.steps.length === 0) return false;
    if (next.guide !== guide && next.lessonId !== state.lessonId) return false;
    const moved = next.from !== state.from || next.to !== state.to || next.guide !== guide;
    const forward = next.to > state.to;
    const cue = next.cue !== null && next.cue !== state.cue ? next.cue : null;
    state = next;
    guide = next.guide;
    setAdult(next.adult);
    if (moved) {
      clock.stop();
      settle();
      if (forward && cue !== null && !ctx.still) {
        // trang vừa vẽ nằm trên, trang mới (nét cũ thành chì) lộ ra bên dưới
        [page, spare] = [spare, page];
        page.mesh.visible = true;
        page.mesh.castShadow = false;
        spare.mesh.visible = true;
        spare.mesh.castShadow = true;
        spare.mesh.position.z = book.hang.z + 0.012;
        turnFor = TURN_MS;
      }
      fresh = load(page, next);
      page.mesh.visible = true;
      if (cue === null) settle();
    }
    if (cue !== null) startDemo(cue);
    return true;
  }

  const touch: DeskTouchable = { id: "board", label: "Sổ vẽ của Annie", object: easel, tap: { on: "board" } };
  const { at, yaw, scale } = plan.annie;
  const top = plan.book.legs + 0.3 + (H + 0.25) * Math.cos(book.board.rotation.x);
  const back = plan.book.z - H * Math.sin(-book.board.rotation.x);
  tick(0, 0);

  return {
    group,
    staging: {
      annie: { at: V(...at), yaw, scale },
      frame: new THREE.Box3(V(plan.book.x - W / 2 - 0.38, 0, back), V(plan.book.x + W / 2 + 0.38, top, plan.book.z + 0.6)),
      pitch: plan.pitch,
    },
    touchables: () => [touch],
    update,
    tick,
    dispose() {
      clock.stop();
      for (const p of pages) p.dispose();
      map.dispose();
      disposeTree(group);
      disposeMaterials(m);
    },
  };
}
