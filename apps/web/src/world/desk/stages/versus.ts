/** Phần chung của các màn "bên nào hơn": từng vật vào chỗ, nhịp cuối mới lộ kết quả. */
import * as THREE from "three";
import { countOff, type Actor } from "./actor";
import { range, type LineupHand, type Show } from "./common";
import type { Move } from "./reel";

/** Vật chạy bằng bánh hay lướt: không nhún như con vật. */
const GLIDE = new Set(["bike", "motorbike", "car", "bus", "train", "plane", "rocket", "boat", "ship", "fish", "whale", "snail", "snake"]);
export const glides = (prop: string): boolean => GLIDE.has(prop);

/** Diễn kết quả đúng MỘT lần; quay lại nhịp cũ hay nhịp cuối chỉ nhún nhắc lại, không đổi kết quả. */
export function versus(h: LineupHand, actors: readonly Actor[], reveal: (winner: Actor) => Move[]): Pick<Show, "beat" | "recount" | "tick"> {
  const { script, reel, focus } = h;
  const winner = actors[script.items[0]!.amount! > script.items[1]!.amount! ? 0 : 1]!;
  const seen = new Set<number>();
  let shown = false;
  const look = (a: Actor): Move => ({
    dur: 0,
    end: () => {
      const p = a.root.getWorldPosition(new THREE.Vector3());
      p.y += a.size.y * 0.6;
      focus(p);
    },
  });
  return {
    beat(i, count) {
      const last = i === count - 1;
      const want = last ? range(actors.length) : script.beats[i]!.items;
      const fresh = want.filter((k) => !seen.has(k));
      for (const k of fresh) {
        seen.add(k);
        reel.push(look(actors[k]!), actors[k]!.drop(0.55, 2.4), { dur: 0.3 });
      }
      if (last && !shown) {
        shown = true;
        reel.push(...reveal(winner), look(winner), winner.hop(0.5, 0.34));
      } else if (!fresh.length) {
        for (const k of want) reel.push(actors[k]!.hop(0.45, 0.3), { dur: 0.2 });
      }
    },
    recount: () => countOff(reel, actors, 1.6, 0.3),
    tick: (_t, dt) => actors.forEach((a) => a.tick(dt)),
  };
}
