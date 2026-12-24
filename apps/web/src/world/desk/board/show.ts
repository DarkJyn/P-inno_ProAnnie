/** Cảnh "show": thứ bé cần lấy ra bàn, thật to; hoặc món vừa làm xong bên cạnh Annie. */
import * as THREE from "three";
import { CAT_GUIDE, HOUSE_GUIDE } from "@/howto/drawGuides";
import { finalizeGuide } from "@/howto/finalize";
import type { HowtoGuide } from "@/howto/schema";
import { Parts, V, contact, craft, disposeTree, lathe, noiseFill, canvas, rbox, ss } from "../kit";
import { makeProp } from "../props/index";
import type { DeskSet, DeskSetContext } from "../set";
import type { DeskShot } from "../types";
import { PAPER } from "./folding";
import { Crayon } from "./coloring";
import { InkPage, PAGE_MARGIN, PAGE_TOP, paperMap } from "./inkPage";
import { BOARD_PLANS, TRAY_FRONT, WAX, HelperPair, crayonStick, disposeMaterials, holesFor, kidScissors, makeMaterials, sketchbook, sketchbookBox, vivid, type Materials } from "./props";
import { PuffyStar, starMap } from "./star";
import { boundsOfGuide, strokesFor, type InkStroke, type Pt } from "./strokes";

type ShowShot = Extract<DeskShot, { type: "show" }>;

interface Exhibit {
  group: THREE.Group;
  /** Nửa bề ngang, chiều cao, độ sâu phía trước. */
  half: number;
  height: number;
  depth: number;
  pitch: number;
  /** Hộp bao thật khi vật không cân quanh gốc. */
  box?: THREE.Box3;
  tick?(t: number): void;
  dispose?(): void;
}

/** Một tờ giấy thật nằm trên bàn. curl: góc xa cong lên; tờ nằm dưới để phẳng (0) thì không bao giờ đâm xuyên tờ trên. */
function sheetOnDesk(w: number, d: number, tone: string, seed: number, curl: number): THREE.Mesh {
  const g = new THREE.BoxGeometry(w, 0.03, d, 28, 1, 22);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i) / w + 0.5, p.getZ(i) / d + 0.5];
    p.setY(i, p.getY(i) + 0.02 + curl * (0.5 * Math.pow(ss(0.72, 1.12, x * 0.6 + (1 - z) * 0.55), 1.6) + 0.05 * Math.pow(ss(0.3, 0, x), 2)));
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
  const under = sheetOnDesk(4.5, 3.5, "#efe2c6", 5, 0);
  under.rotation.y = -0.05;
  const sheet = sheetOnDesk(4.5, 3.5, "#fdf4e1", 9, 1);
  sheet.position.y = 0.045;
  sheet.rotation.y = 0.05;
  const big = new THREE.Group();
  big.add(crayonStick(m, WAX, 3.5, 0.34));
  lay(big, -1.75, 0.95, 0.5, 0.34, 0.08);
  group.add(under, sheet, big);
  contact(group, [[0.05, 0.1, 2.75, 2.2, 0.6]]);
  return {
    group,
    half: 2.55,
    height: 1.1,
    depth: 1.9,
    pitch: 0.46,
    tick(t) {
      big.position.y = 0.42 + 0.06 * Math.max(0, Math.sin(t * 1.7));
    },
  };
}

/** Kéo của bé cạnh dải giấy màu vừa cắt. */
function scissorsAndStrip(m: Materials): Exhibit {
  const group = new THREE.Group();
  const kit = kidScissors(m);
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
  const map = starMap("#ffd040", "#c47a08", false);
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

/** Viền nâu của tranh đã tô. */
const OUTLINE = "#4a2c26";

type Fill = { part: string; color: string; angle: number; close?: boolean };
const COLORING: Record<string, { guide: () => HowtoGuide | null; fills: Fill[] }> = {
  cat: { guide: () => finalizeGuide(CAT_GUIDE), fills: [{ part: "ears", color: "#ef8433", angle: -1.2, close: true }, { part: "head", color: "#f79a3e", angle: -0.75 }] },
  house: {
    guide: () => finalizeGuide(HOUSE_GUIDE),
    fills: [
      { part: "wall", color: "#f7c65a", angle: -0.9 },
      { part: "roof", color: "#e65a40", angle: -0.35 },
      { part: "door", color: "#4f82c8", angle: -1.4, close: true },
      { part: "window", color: "#86c8e2", angle: -0.6 },
      { part: "sun", color: "#ffb91f", angle: -0.8 },
    ],
  },
};

const strokesOfOne = (guide: HowtoGuide, part: string): InkStroke[] =>
  strokesFor({ ...guide, steps: [{ title: "", detail: "", show: [part], hide: [], focus: [] }] }, 0, 0).fresh;

/** Mũi mèo quá nhỏ cho nét viền thường: phóng to từ chóp dưới (chỗ miệng bắt đầu) rồi tô đặc, viền mảnh. */
function noseOf(guide: HowtoGuide): { shape: Pt[]; same(s: InkStroke): boolean } | null {
  const s = strokesOfOne(guide, "mouth")[0];
  if (!s) return null;
  const tip = s.pts.reduce((a, b) => (b[1] > a[1] ? b : a));
  const first = s.pts[0]!;
  return {
    shape: s.pts.map((p): Pt => [tip[0] + (p[0] - tip[0]) * 1.45, tip[1] + (p[1] - tip[1]) * 1.35]),
    same: (o) => o.length === s.length && o.pts[0]![0] === first[0] && o.pts[0]![1] === first[1],
  };
}

/** Bức tranh vừa vẽ xong, đã tô sáp, dựng trên sổ. */
function finishedDrawing(m: Materials, key: string, ctx: DeskSetContext): Exhibit | null {
  const art = COLORING[key];
  const guide = art?.guide();
  if (!art || !guide) return null;
  const plan = BOARD_PLANS[ctx.layout];
  const [W, H] = plan.page;
  const book = sketchbook(m, W, H, plan.book.legs);
  const box = boundsOfGuide(guide);
  const every = strokesFor(guide, 0, guide.steps.length - 1).fresh;
  const k = Math.min((W - PAGE_MARGIN * 2) / box.w, (H - PAGE_MARGIN - PAGE_TOP) / box.h);
  const middle = PAGE_TOP + (H - PAGE_MARGIN - PAGE_TOP) / 2;
  const nose = key === "cat" ? noseOf(guide) : null;
  const map = paperMap(W, H, holesFor(W), (c, px) => {
    const at = (p: Pt): Pt => [(W / 2 + (p[0] - box.x - box.w / 2) * k) * px, (middle + (p[1] - box.y - box.h / 2) * k) * px];
    const crayon = new Crayon(c, px);
    art.fills.forEach((f, n) => {
      if (!guide.parts.some((p) => p.id === f.part)) return;
      strokesOfOne(guide, f.part).forEach((s, i) => {
        const [first, end] = [s.pts[0]!, s.pts[s.pts.length - 1]!];
        const closed = Math.hypot(first[0] - end[0], first[1] - end[1]) < 4;
        if (closed || f.close) crayon.fill(s.pts.map(at), f.color, f.angle + i * 0.5, 31 + n * 7 + i);
      });
    });
    if (nose) crayon.solid(nose.shape.map(at), "#f0808c", OUTLINE);
  });
  const page = new InkPage(W, H, map, { lead: Number.parseInt(OUTLINE.slice(1), 16), opaque: true });
  page.fit(box);
  page.setStrokes(nose ? every.filter((s) => !nose.same(s)) : every, []);
  page.mesh.position.copy(book.hang);
  book.board.add(page.mesh);
  return {
    group: book.group,
    half: W / 2 + 0.38,
    height: plan.book.legs + H + 0.4,
    depth: TRAY_FRONT,
    pitch: plan.pitch,
    box: sketchbookBox(W, H, plan.book.legs),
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
  // Chuông luôn ở góc trái, cốc luôn ở góc phải (lõi đặt cốc cạnh Annie, chuông phía đối diện): suốt bài Annie đứng bên
  // phải, và món đồ lùi khỏi hai góc gần. Màn dọc thì món đồ ở phía trước, Annie phía sau.
  // Bức tranh làm xong đứng đúng chỗ quyển sổ lúc vẽ: từ bước cuối sang màn khoe tranh không gì xê dịch.
  const scale = board ? plan.annie.scale : wide ? 1.0 : 0.94;
  const tall = e.height > 2;
  /** Nửa chỗ dành cho món đồ: món hẹp cũng chừa bằng món rộng để khung hình, cốc và chuông không xê dịch giữa các màn. */
  const seat = board ? e.half : Math.max(e.half, wide ? 2.3 : 2.5);
  const x = board ? plan.book.x : wide ? -(seat + 0.1) + 1.0 : tall ? -0.45 : 0;
  const size = wide || board || !tall ? 1 : 0.76;
  const itemZ = board ? plan.book.z : wide ? (tall ? 0 : -2.4) : e.depth + (tall ? 3.4 : 1.3);
  e.group.scale.setScalar(size);
  e.group.position.set(x, 0, itemZ);
  group.add(e.group);
  const annie = board ? V(...plan.annie.at) : wide ? V(x + seat + 1.75, 0, 0.2) : V(1.5, 0, -0.6);
  const pair = new HelperPair(m, 1.1);
  pair.group.position.set(x - e.half * (wide ? 0.75 : 0.6), 0, itemZ + e.depth + 0.9);
  group.add(pair.group);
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
      annie: { at: annie, yaw: board ? plan.annie.yaw : wide ? -0.24 : -0.12, scale },
      frame: e.box?.clone().translate(V(x, 0, itemZ)) ?? new THREE.Box3(V((wide ? x : 0) - seat, 0, itemZ - e.depth), V((wide ? x : 0) + seat, e.height * size, itemZ + e.depth + (shot.adult ? 1.4 : 0))),
      pitch: wide ? e.pitch : board ? plan.pitch : 0.5,
    },
    touchables: () => [{ id: "board", label: state.glad ? "Món vừa làm xong" : "Đồ cần lấy", object: e.group, tap: { on: "board" } }],
    update(next) {
      if (next.type !== "show" || next.prop !== state.prop || next.glad !== state.glad || next.adult !== state.adult) return false;
      state = next;
      look();
      return true;
    },
    tick(t, dt) {
      pair.tick(state.adult, t, dt, ctx.still);
      if (!ctx.still) e.tick?.(t);
    },
    dispose() {
      e.dispose?.();
      disposeTree(group);
      disposeMaterials(m);
    },
  };
}
