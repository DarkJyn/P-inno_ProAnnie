/**
 * Đạo diễn: giữ nhịp (4 giây một nhịp, focus_step luôn thắng, đứng ở nhịp cuối), mở câu đố, khung hình.
 * Từng màn (groups, lineup, trail, hero, blocks) chỉ dựng đồ và xếp động tác.
 */
import * as THREE from "three";
import type { StageScript } from "@proannie/edukit/stage";
import { V, disposeTree } from "../kit";
import type { DeskSet, DeskSetContext, DeskStaging } from "../set";
import type { DeskShot } from "../types";
import { AREAS, BESIDE, stageMaterials, type Area, type Show, type Stagehand } from "./common";
import { QuizRow } from "./quiz";
import { Reel } from "./reel";

export type StageShot = Extract<DeskShot, { type: "stage" }>;
export type ShowFactory<S extends StageScript = StageScript> = (hand: Stagehand & { script: S }) => Show;

const BEAT_S = 4;
/** Chờ bệ, khay mọc lên xong rồi mới bắt đầu diễn. */
const LEAD_S = 0.55;
/** Khoảng cách máy quay ước lượng, để bù phối cảnh khi gộp hai hộp. */
const REACH = 24;

/** Hộp gộp cho máy quay: đồ phía sau trông nhỏ hơn, nên không cần giữ nguyên bề rộng của nó ở mép trước. */
export function framing(content: THREE.Box3, front: THREE.Box3 | null): THREE.Box3 {
  if (!front) return content.clone();
  const cx = (Math.min(content.min.x, front.min.x) + Math.max(content.max.x, front.max.x)) / 2;
  const k = (REACH - front.max.z) / (REACH - content.max.z);
  const left = Math.min(cx + (content.min.x - cx) * k, front.min.x);
  const right = Math.max(cx + (content.max.x - cx) * k, front.max.x);
  return new THREE.Box3(V(left, 0, content.min.z), V(right, content.max.y, front.max.z));
}

export function direct(shot: StageShot & { script: StageScript }, ctx: DeskSetContext, make: ShowFactory): DeskSet {
  const { script } = shot;
  const lofty =
    (script.stage === "lineup" && script.items.every((i) => i.units === 0) && script.by !== "speed" && script.by !== "length") ||
    (script.stage === "groups" && script.layout === "stacks") || (script.stage === "hero" && (script.hero.type === "clock" || script.hero.type === "thing")) || (script.stage === "blocks" && script.prop !== null);
  const area: Area = lofty && ctx.layout !== "wide" ? BESIDE[ctx.layout] : AREAS[ctx.layout];
  const M = stageMaterials();
  const reel = new Reel(() => ctx.still);
  const focus = (p: THREE.Vector3 | null) => {
    ctx.annie.lookAt(p);
    ctx.annie.pointAt(p);
  };
  const show = make({ script, ctx, area, M, reel, focus });
  const { group } = show;
  const beats = script.beats.length;
  const pitch = show.pitch ?? area.pitch;

  const quiz =
    script.quiz?.mode === "props" && script.quiz.choices.length > 1
      ? new QuizRow(script.quiz, M, reel, ctx.layout, AREAS[ctx.layout].cx, 0, show.relative)
      : null;
  if (quiz) group.add(quiz.group);

  const staging: DeskStaging = { annie: { ...area.annie, at: area.annie.at.clone() }, frame: framing(show.box, null), pitch };

  let given = shot.beat;
  let now = -1;
  let since = 0;
  let quizOpen = false;

  function play(i: number) {
    if (i === now) return;
    reel.rush();
    // nhảy cóc (focus_step 1 → 3): các nhịp giữa vẫn diễn, chỉ nhanh hơn, để số lượng luôn đúng
    for (let k = now + 1; k < i; k++) show.beat(k, beats);
    reel.calm();
    show.beat(i, beats);
    now = i;
    since = 0;
  }

  function openQuiz() {
    if (quizOpen) return;
    quizOpen = true;
    play(beats - 1);
    reel.rush();
    reel.calm();
    reel.push({ dur: 0, end: () => focus(null) });
    if (!quiz) return;
    const box = show.makeRoom?.(quiz.props) ?? show.box;
    staging.pitch = Math.max(pitch, area.quizPitch);
    quiz.place(box.max.z, staging.pitch);
    staging.frame = framing(box, quiz.box);
    // máy quay lùi ra tới nơi rồi khối mới rơi xuống, kẻo rơi ngoài mép khung hình
    reel.wait(0.7);
    quiz.show(() => ctx.invalidate());
  }

  const clampBeat = (n: number) => Math.min(beats, Math.max(1, Math.round(n) || 1)) - 1;
  reel.wait(LEAD_S);
  play(given === null ? 0 : clampBeat(given));
  if (shot.quizOpen) openQuiz();

  return {
    group,
    staging,
    touchables: () => [...(show.touchables?.() ?? []), ...(quiz?.touchables() ?? [])],
    update(next) {
      if (next.type !== "stage" || next.id !== shot.id || !next.script) return false;
      if (next.beat !== given) {
        given = next.beat;
        if (given !== null && !quizOpen) play(clampBeat(given));
      }
      if (next.quizOpen) openQuiz();
      return true;
    },
    answer(index, correct) {
      const first = quiz?.answer(index, correct) ?? false;
      if (first) ctx.annie.play("cheer", false, () => undefined);
      // sai: Annie cùng bé đếm lại, không chê
      if (first || !correct) {
        show.recount();
        reel.push({ dur: 0, end: () => focus(null) });
      }
      if (first) ctx.invalidate();
      return first ? quiz!.spot(index) : null;
    },
    tick(t, dt) {
      since += dt;
      if (given === null && !quizOpen && now < beats - 1 && since > BEAT_S + (now === 0 ? LEAD_S : 0)) play(now + 1);
      reel.tick(dt);
      show.tick?.(t, dt);
      quiz?.tick(dt, ctx.still);
    },
    dispose() {
      reel.clear();
      quiz?.dispose();
      show.dispose?.();
      disposeTree(group);
      for (const m of Object.values(M)) m.dispose();
    },
  };
}
