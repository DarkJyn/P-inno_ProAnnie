/** Bộ cảnh câu trả lời: chọn sân khấu theo script.stage. script null = Annie lại gần, kể bằng cử chỉ. */
import type { StageScript } from "@proannie/edukit/stage";
import type { DeskSet, DeskSetContext, DeskSetFactory } from "../set";
import { createBlocks } from "./blocks";
import { direct, type StageShot } from "./director";
import { createGroups } from "./groups";
import { createHero } from "./hero";
import { createLineup } from "./lineup";
import { createNature } from "./nature";
import { createTalk } from "./talk";
import { createTrail } from "./trail";

type Of<K extends StageScript["stage"]> = Extract<StageScript, { stage: K }>;

function open(shot: StageShot & { script: StageScript }, ctx: DeskSetContext): DeskSet {
  const { script } = shot;
  switch (script.stage) {
    case "nature":
      return createNature(shot, ctx);
    case "groups":
      return direct(shot, ctx, (h) => createGroups({ ...h, script }));
    case "lineup":
      return direct(shot, ctx, (h) => createLineup({ ...h, script }));
    case "trail":
      return direct(shot, ctx, (h) => createTrail({ ...h, script }));
    case "hero":
      return direct(shot, ctx, (h) => createHero({ ...h, script }));
    case "blocks":
      return direct(shot, ctx, (h) => createBlocks({ ...h, script }));
  }
}

export const createSet: DeskSetFactory<StageShot> = (shot, ctx) => (shot.script ? open({ ...shot, script: shot.script }, ctx) : createTalk(shot, ctx));

export type StageOf<K extends StageScript["stage"]> = Of<K>;
