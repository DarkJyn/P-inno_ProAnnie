// @vitest-environment node
/**
 * Kiểm tra khớp nối giữa bảng từ vựng (vocab.ts) và engine 3D mà không cần WebGL:
 * địa hình nào cũng dựng được, có vùng chạm cho mọi vật của nó, và mọi hiệu ứng khai báo cho nó đều chạy được.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { DIORAMA_FX, DIORAMA_PLACES, DIORAMA_TARGETS } from "../src/diorama/vocab";
import { PLACE_BUILDERS } from "../src/diorama/engine/places";
import { FX_FACTORIES, makeFxContext } from "../src/diorama/engine/fx";

const finite = (v: THREE.Vector3) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

describe("engine khớp với bảng từ vựng", () => {
  it("có builder cho đúng 5 địa hình và factory cho mọi hiệu ứng", () => {
    expect(Object.keys(PLACE_BUILDERS).sort()).toEqual([...DIORAMA_PLACES].sort());
    expect(Object.keys(FX_FACTORIES).sort()).toEqual(Object.keys(DIORAMA_FX).filter((k) => !DIORAMA_FX[k]!.standee).sort());
  });

  for (const name of DIORAMA_PLACES) {
    describe(name, () => {
      it("dựng được, có vùng chạm cho mọi vật thuộc địa hình này", () => {
        const place = PLACE_BUILDERS[name]();
        expect(place.root).toBeInstanceOf(THREE.Group);
        const wanted = Object.keys(DIORAMA_TARGETS).filter((t) => DIORAMA_TARGETS[t]!.places.includes(name));
        expect(Object.keys(place.targets).sort()).toEqual(wanted.sort());
        for (const spot of Object.values(place.targets)) {
          expect(finite(spot.pos)).toBe(true);
          expect(spot.r).toBeGreaterThan(0.3);
        }
        for (const key of ["center", "water"] as const) if (place.anchors[key]) expect(finite(place.anchors[key]!)).toBe(true);
        expect(() => {
          place.update(0, 0.016, {});
          place.update(1.5, 0.016, { rain: 1, wind: 1, river_flow: 1 });
        }).not.toThrow();
      });

      it("mọi hiệu ứng của địa hình này tạo được và chạy qua cả 3 mức", () => {
        const place = PLACE_BUILDERS[name]();
        const ctx = makeFxContext(place);
        const keys = Object.keys(FX_FACTORIES).filter((k) => DIORAMA_FX[k]!.places.includes(name));
        expect(keys.length).toBeGreaterThan(0);
        const instances = keys.map((k) => [k, FX_FACTORIES[k]!(ctx)] as const);
        for (const level of [2, 1, 0, 2] as const) {
          for (const [k, fx] of instances) {
            expect(() => fx.setLevel(level, level === 0), k).not.toThrow();
          }
          for (let f = 0; f < 5; f++) for (const [k, fx] of instances) expect(() => fx.update(f * 0.4, 0.4), k).not.toThrow();
          place.update(2, 0.4, {});
        }
        for (const [k, fx] of instances) {
          expect(finite(fx.focus), k).toBe(true);
          fx.object.traverse((o) => expect(finite(o.position) && finite(o.scale), `${k}/${o.type}`).toBe(true));
        }
        expect(ctx.env.daylight).toBeGreaterThanOrEqual(0);
        expect(ctx.env.daylight).toBeLessThanOrEqual(1);
      });
    });
  }

  it("ban đêm tối hơn ban ngày", () => {
    const place = PLACE_BUILDERS.meadow();
    const ctx = makeFxContext(place);
    const day = FX_FACTORIES.day!(ctx);
    const night = FX_FACTORIES.night!(ctx);
    day.setLevel(2, true);
    night.setLevel(0, true);
    day.update(0, 0.016);
    night.update(0, 0.016);
    const bright = ctx.env.daylight;
    day.setLevel(0, true);
    night.setLevel(2, true);
    day.update(0, 0.016);
    night.update(0, 0.016);
    expect(ctx.env.daylight).toBeLessThan(bright - 0.4);
    expect(ctx.env.sky).toBe("night");
  });
});
