/** Cảnh "show": thứ bé cần lấy ra bàn, thật to; hoặc món vừa làm xong bên cạnh Annie. */
import * as THREE from "three";
import { CAT_GUIDE, HOUSE_GUIDE } from "@/howto/drawGuides";
import { finalizeGuide } from "@/howto/finalize";
import type { HowtoGuide } from "@/howto/schema";
import { C, Parts, V, contact, craft, disposeTree, lathe, noiseFill, canvas, rbox, ss } from "../kit";
import { makeProp } from "../props/index";
import type { DeskSet, DeskSetContext } from "../set";
import type { DeskShot } from "../types";
import { PAPER } from "./folding";
import { InkPage, paperMap } from "./inkPage";
import { BOARD_PLANS, crayonStick, disposeMaterials, grownUpHand, holesFor, vivid, makeMaterials, sketchbook, type Materials } from "./props";
import { PuffyStar, starMap } from "./star";
import { boundsOfGuide, strokesFor, type Pt } from "./strokes";

type ShowShot = Extract<DeskShot, { type: "show" }>;

interface Exhibit {
  group: THREE.Group;
  /** Nửa bề ngang, chiều cao, độ sâu phía trước. */
  half: number;
  height: number;
  depth: number;
  pitch: number;
  tick?(t: number): void;
  dispose?(): void;
}

/** Một tờ giấy thật (dày, góc hơi cong) nằm trên bàn. */
function sheetOnDesk(w: number, d: number, tone: string, seed: number): THREE.Mesh {
  const g = new THREE.BoxGeometry(w, 0.03, d, 28, 1, 22);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i) / w + 0.5, p.getZ(i) / d + 0.5];
    p.setY(i, p.getY(i) + 0.02 + 0.5 * Math.pow(ss(0.72, 1.12, x * 0.6 + (1 - z) * 0.55), 1.6) + 0.05 * Math.pow(ss(0.3, 0, x), 2));
  }
  g.computeVertexNormals();
  const map = canvas(512, 400, (c) => {
    c.fillStyle = tone;
    c.fillRect(0, 0, 512, 400);
    noiseFill(c, 512, 400, 1800, seed, 0.05);
  });
  const mesh = new THREE.Mesh(g, vivid(craft({ map, vc: false, rough: 0.94, grain: 0.03, bump: 0, rim: 0.08 })));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Nằm nghiêng trên bàn: mũi chếch xuống mặt giấy. */
function lay(stick: THREE.Object3D, x: number, z: number, yaw: number, r: number, y = 0) {
  stick.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.cos(yaw), 0, -Math.sin(yaw)));
  stick.position.set(x, r + y, z);
}

function paperAndCrayon(m: Materials): Exhibit {
  const group = new THREE.Group();
  const under = sheetOnDesk(4.5, 3.5, "#efe2c6", 5);
  under.rotation.y = -0.05;
  const sheet = sheetOnDesk(4.5, 3.5, "#fdf4e1", 9);
  sheet.position.y = 0.035;
  sheet.rotation.y = 0.05;
  const big = new THREE.Group();
  big.add(crayonStick(m, C.coral, 3.5, 0.34));
  lay(big, -1.75, 0.95, 0.5, 0.34, 0.08);
  group.add(under, sheet, big);
  contact(group, [[0.05, 0.1, 2.75, 2.2, 0.6]]);
  return {
    group,
    half: 2.55,
    height: 1.1,
    depth: 1.9,
    pitch: 0.5,
    tick(t) {
      big.position.y = 0.42 + 0.06 * Math.max(0, Math.sin(t * 1.7));
    },
  };
}

/** Kéo tròn đầu của bé, đang mở, cạnh dải giấy màu vừa cắt. */
function scissorsAndStrip(m: Materials): Exhibit {
  const group = new THREE.Group();
  const kit = new THREE.Group();
  const metal = new Parts();
  const grip = new Parts();
  for (const s of [-1, 1]) {
    const a = s * 0.2;
    const blade = new THREE.Shape();
    blade.moveTo(-0.04 * s, -0.2);
    blade.lineTo(0.17 * s, -0.12);
    blade.lineTo(0.15 * s, 1.72);
    blade.quadraticCurveTo(0.1 * s, 1.95, -0.02 * s, 1.88);
    blade.lineTo(-0.05 * s, 1.7);
    blade.closePath();
    const e = new THREE.ExtrudeGeometry(blade, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.018, bevelSegments: 3, curveSegments: 12 });
    metal.add(e, 0xe4e6e6, { p: [0, 0, s * 0.05], r: [0, 0, a] });
    const ring = new THREE.TorusGeometry(0.42, 0.125, 18, 56);
    const cx = -Math.sin(a) * -1.18 - s * 0.32;
    grip.add(ring, s > 0 ? C.coral : 0xd94f3a, { p: [cx, -1.2, s * 0.05 + 0.02], s: [0.86, 1.12, 1], r: [0, 0, a * 1.2] });
    grip.add(new THREE.CapsuleGeometry(0.115, 0.62, 8, 20), s > 0 ? C.coral : 0xd94f3a, { p: [Math.sin(a) * 0.4 - s * 0.02, -0.46, s * 0.05 + 0.02], r: [0, 0, a * 1.5] });
  }
  metal.add(lathe([[0.13, -0.16], [0.13, 0.14], [0.1, 0.17], [0.0001, 0.18]], 28, false), 0xe9c98a, { r: [Math.PI / 2, 0, 0], p: [0, 0, 0.06] });
  metal.mesh(m.metal, kit);
  grip.mesh(m.paint, kit);
  kit.rotation.set(-Math.PI / 2, 0, -0.62);
  const lift = new THREE.Group();
  lift.add(kit);
  lift.position.set(-0.35, 0.16, -0.35);
  group.add(lift);
  const strip = new Parts();
  strip.add(rbox(4.9, 0.045, 0.5, 0.02, 2), PAPER.front, { p: [0.1, 0.03, 1.35], r: [0, 0.03, 0] });
  strip.add(rbox(2.0, 0.045, 1.5, 0.02, 2), PAPER.front, { p: [1.55, 0.03, -0.5], r: [0, -0.16, 0] });
  strip.add(rbox(2.0, 0.045, 1.5, 0.02, 2), PAPER.back, { p: [1.62, 0.08, -0.42], r: [0, -0.02, 0] });
  strip.mesh(m.card, group, true, false);
  contact(group, [[-0.4, -0.2, 1.3, 1.7, 0.5], [0.1, 1.37, 2.7, 0.45, 0.5], [1.6, -0.45, 1.3, 1.05, 0.5]]);
  return { group, half: 2.65, height: 0.8, depth: 1.8, pitch: 0.55 };
}

/** Ngôi sao phồng thật to tựa trên đế gỗ. */
function bigStar(m: Materials): Exhibit {
  const group = new THREE.Group();
  const map = starMap("#ffd040", "#c47a08");
  const mat = vivid(craft({ map, vc: false, rough: 0.55, grain: 0.04, bump: 0.001, rim: 0.35 }));
  const star = new PuffyStar(mat);
  star.shape({ dents: [1, 1, 1, 1, 1], flat: 0.2 });
  const holder = new THREE.Group();
  star.mesh.scale.setScalar(1.95);
  holder.add(star.mesh);
  holder.position.set(0, 1.93, 0);
  group.add(holder);
  new Parts().add(lathe([[0.0001, 0], [1.25, 0], [1.34, 0.05], [1.36, 0.14], [1.3, 0.25], [1.16, 0.3], [0.0001, 0.3]], 64, false), 0xc98f55).mesh(m.wood, group);
  contact(group, [[0, 0, 1.9, 1.5, 0.66]]);
  return {
    group,
    half: 2.05,
    height: 4.0,
    depth: 1.35,
    pitch: 0.2,
    tick(t) {
      holder.position.y = 2.02 + 0.07 * Math.sin(t * 1.8);
      holder.rotation.set(-0.08, 0.28 * Math.sin(t * 0.8), 0.05 * Math.sin(t * 1.3));
    },
  };
}

type Fill = { part: string; color: string; close?: boolean };
const COLORING: Record<string, { guide: () => HowtoGuide | null; fills: Fill[] }> = {
  cat: { guide: () => finalizeGuide(CAT_GUIDE), fills: [{ part: "ears", color: "#f08a3c", close: true }, { part: "head", color: "#f7a24f" }, { part: "mouth", color: "#ef7f86" }] },
  house: { guide: () => finalizeGuide(HOUSE_GUIDE), fills: [{ part: "wall", color: "#f7cf74" }, { part: "roof", color: "#e9674b" }, { part: "door", color: "#5f8fd0", close: true }, { part: "window", color: "#9fd3e6" }, { part: "sun", color: "#ffc02e" }] },
};

/** Bức tranh vừa vẽ xong, đã tô sáp, dựng trên sổ. */
function finishedDrawing(m: Materials, key: string, ctx: DeskSetContext): Exhibit | null {
  const art = COLORING[key];
  const guide = art?.guide();
  if (!art || !guide) return null;
  const plan = BOARD_PLANS[ctx.layout];
  const [W, H] = plan.page;
  const book = sketchbook(m, W, H, plan.book.legs);
  const box = boundsOfGuide(guide);
  const margin = 0.55;
  const top = 0.72;
  const k = Math.min((W - margin * 2) / box.w, (H - margin - top) / box.h);
  const map = paperMap(W, H, holesFor(W), (c, px) => {
    const at = (p: Pt): Pt => [(W / 2 + (p[0] - box.x - box.w / 2) * k) * px, (H - margin - (H - margin - top) / 2 + (p[1] - box.y - box.h / 2) * k) * px];
    art.fills.forEach((f, n) => {
      const part = guide.parts.findIndex((p) => p.id === f.part);
      if (part < 0) return;
      const { fresh } = strokesFor({ ...guide, steps: [{ title: "", detail: "", show: [f.part], hide: [], focus: [] }] }, 0, 0);
      for (const s of fresh) {
        const [first, end] = [s.pts[0]!, s.pts[s.pts.length - 1]!];
        const closed = Math.hypot(first[0] - end[0], first[1] - end[1]) < 4;
        if (!closed && !f.close) continue;
        c.save();
        c.beginPath();
        s.pts.forEach((p, i) => (i ? c.lineTo(...at(p)) : c.moveTo(...at(p))));
        c.closePath();
        c.clip();
        c.globalAlpha = 0.92;
        c.fillStyle = f.color;
        c.fillRect(0, 0, W * px, H * px);
        // vệt tô qua lại của bé
        c.globalAlpha = 0.16;
        c.lineCap = "round";
        for (let i = -20; i < 90; i++) {
          c.strokeStyle = i % 3 ? f.color : "#fff3d8";
          c.lineWidth = 0.085 * px;
          c.beginPath();
          c.moveTo(i * 0.11 * px, -10);
          c.lineTo((i * 0.11 - 1.6 - 0.1 * Math.sin(i * 2.1 + n)) * px, H * px + 10);
          c.stroke();
        }
        c.restore();
      }
    });
  });
  const page = new InkPage(W, H, map, { wax: 0x4a3230 });
  page.fit(box, margin, top);
  page.setStrokes([], strokesFor(guide, 0, guide.steps.length - 1).fresh);
  page.setDrawn(1e6);
  page.mesh.position.copy(book.hang);
  book.board.add(page.mesh);
  return {
    group: book.group,
    half: W / 2 + 0.38,
    height: plan.book.legs + H + 0.4,
    depth: 0.6,
    pitch: plan.pitch,
    dispose() {
      page.dispose();
      map.dispose();
    },
  };
}

function anything(key: string): Exhibit {
  const p = makeProp(key, { size: 3.3, detail: 2 });
  contact(p.group, [[0, 0, Math.max(0.8, p.size.x * 0.62), Math.max(0.7, p.size.z * 0.8), 0.66]]);
  return { group: p.group, half: p.size.x / 2 + 0.1, height: p.size.y, depth: p.size.z / 2 + 0.1, pitch: 0.24 };
}

function exhibit(shot: ShowShot, m: Materials, ctx: DeskSetContext): Exhibit {
  const done = shot.glad ? finishedDrawing(m, shot.prop, ctx) : null;
  if (done) return done;
  if (shot.prop === "crayon" || shot.prop === "pencil") return paperAndCrayon(m);
  if (shot.prop === "scissors" || shot.prop === "rectangle") return scissorsAndStrip(m);
  if (shot.prop === "star") return bigStar(m);
  return anything(shot.prop);
}

export function createShow(shot: ShowShot, ctx: DeskSetContext): DeskSet {
  const m = makeMaterials();
  const group = new THREE.Group();
  const e = exhibit(shot, m, ctx);
  const wide = ctx.layout === "wide";
  const board = shot.glad && shot.prop in COLORING;
  const plan = BOARD_PLANS[ctx.layout];
  const scale = wide ? 1.0 : board ? plan.annie.scale : 1.05;
  // Annie đứng bên phải món đồ; màn dọc thì món đồ ở phía trước, Annie phía sau
  const x = wide ? -(e.half + 0.1) + 1.0 : 0;
  const tall = e.height > 2;
  const size = wide || board || !tall ? 1 : 0.76;
  const itemZ = wide || board ? 0 : e.depth + (tall ? 3.4 : 1.3);
  e.group.scale.setScalar(size);
  e.group.position.set(x, 0, itemZ);
  group.add(e.group);
  const annie = board && !wide ? V(...plan.annie.at) : wide ? V(x + e.half + 1.75, 0, board ? 0.7 : 0.2) : V(0, 0, -0.6);
  let hand: THREE.Group | null = null;
  if (shot.adult) {
    hand = new THREE.Group();
    const palm = grownUpHand(m, wide ? 8 : 20);
    palm.position.z = -5.4;
    hand.add(palm);
    hand.position.set(x - e.half * 0.55, 0, itemZ + e.depth + 6.1);
    group.add(hand);
  }
  let state = shot;
  const eye = V();
  const look = () => {
    const aim = state.turn === "annie" && !state.glad;
    if (!aim) {
      ctx.annie.lookAt(null);
      ctx.annie.pointAt(null);
      return;
    }
    e.group.localToWorld(eye.set(e.half * 0.35, e.height * 0.55, 0));
    ctx.annie.lookAt(eye);
    ctx.annie.pointAt(wide ? eye : null);
  };
  look();

  return {
    group,
    staging: {
      annie: { at: annie, yaw: wide ? -0.24 : board ? plan.annie.yaw : 0, scale },
      frame: new THREE.Box3(V(x - e.half, 0, itemZ - e.depth), V(x + e.half, e.height * size, itemZ + e.depth + (shot.adult ? 1.5 : 0))),
      pitch: wide ? e.pitch : board ? plan.pitch : 0.5,
    },
    touchables: () => [{ id: "board", label: state.glad ? "Món vừa làm xong" : "Đồ cần lấy", object: e.group, tap: { on: "board" } }],
    update(next) {
      if (next.type !== "show" || next.prop !== state.prop || next.glad !== state.glad || next.adult !== state.adult) return false;
      state = next;
      look();
      return true;
    },
    tick(t) {
      if (!ctx.still) e.tick?.(t);
    },
    dispose() {
      e.dispose?.();
      disposeTree(group);
      disposeMaterials(m);
    },
  };
}
