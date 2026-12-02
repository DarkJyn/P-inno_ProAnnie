// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { Renderer, createParser, type ElementNode } from "@openuidev/react-lang";
import { edukitJSONSchema, edukitLibrary } from "../src/library";
import { DIORAMA_DEMOS } from "../src/fixtures/dioramas";
import { DIORAMA_FX, DIORAMA_PLACES, DIORAMA_TARGETS, resolveFx, type DioramaPlace } from "../src/diorama/vocab";
import { quizOptions, sceneAt } from "../src/diorama/state";
import { DioramaCanvas } from "../src/diorama/DioramaCanvas";
import { createSlots } from "../src/diorama/slots";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const parser = createParser(edukitJSONSchema(), "Scene");
import { expandQuiz, expandSteps } from "../src/diorama/compact";

describe("các cảnh mẫu Diorama (thư viện hình + ví dụ cho prompt)", () => {
  it("mỗi địa hình có ít nhất một cảnh mẫu", () => {
    const places = DIORAMA_DEMOS.map((d) => ((parser.parse(d.program).root!.props.children as ElementNode[])[0]!.props.place as string));
    for (const p of DIORAMA_PLACES) expect(places).toContain(p);
  });

  for (const demo of DIORAMA_DEMOS) {
    describe(demo.title, () => {
      const r = parser.parse(demo.program);
      const main = (r.root!.props.children as ElementNode[])[0]!;
      const place = main.props.place as DioramaPlace;
      const steps = expandSteps(main.props.steps);

      it("đúng cú pháp, nhãn ngắn, mọi hiệu ứng đều chạy được ở địa hình đó", () => {
        expect(r.meta.errors).toEqual([]);
        expect(r.meta.unresolved).toEqual([]);
        expect(main.typeName).toBe("Diorama");
        expect(steps.length).toBeGreaterThanOrEqual(2);
        expect(steps.length).toBeLessThanOrEqual(5);
        for (const s of steps) {
          expect(s.label.trim(), JSON.stringify(s)).not.toBe("");
          expect(s.label.trim().split(/\s+/).length, s.label).toBeLessThanOrEqual(6);
          expect(s.picture, s.label).toBeTruthy();
          for (const fx of s.fx ?? []) expect(Object.keys(DIORAMA_FX), fx).toContain(fx);
          expect(resolveFx(s.fx, place), s.label).toEqual(s.fx ?? []);
        }
      });

      it("câu đố (nếu có) hỏi được ở bước cuối", () => {
        const quiz = expandQuiz(main.props.quiz);
        if (!quiz) return;
        expect(quiz.question.trim().split(/\s+/).length).toBeLessThanOrEqual(10);
        expect(Object.keys(DIORAMA_TARGETS)).toContain(quiz.answer);
        expect(quizOptions(sceneAt(place, steps, steps.length), quiz.answer)).toContain(quiz.answer);
      });

      it("vẽ được (bản 2D trong jsdom) không lỗi", () => {
        const onError = vi.fn();
        const { container } = render(<Renderer response={demo.program} library={edukitLibrary} onError={onError} />);
        expect(container.querySelectorAll(".ek-tile")).toHaveLength(steps.length);
        expect(onError.mock.calls.flatMap((c) => c[0]).filter((e: { code: string }) => e.code === "render-error")).toEqual([]);
      });
    });
  }
});

describe("createSlots: giới hạn số sa bàn 3D chạy cùng lúc", () => {
  it("cấp tối đa `max` chỗ; trả chỗ thì người khác mới lấy được", () => {
    const slots = createSlots(2);
    const [a, b, c] = [{}, {}, {}];
    expect(slots.tryAcquire(a)).toBe(true);
    expect(slots.tryAcquire(a)).toBe(true); // đã giữ rồi thì vẫn là có
    expect(slots.tryAcquire(b)).toBe(true);
    expect(slots.tryAcquire(c)).toBe(false);
    slots.release(a);
    expect(slots.tryAcquire(c)).toBe(true);
  });
});

describe("DioramaCanvas chỉ chạy 3D khi đang ở trong màn hình", () => {
  type Cb = (entries: { isIntersecting: boolean }[]) => void;
  function stubIO() {
    const observers: { cb: Cb; el: Element | null }[] = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        private rec: { cb: Cb; el: Element | null };
        constructor(cb: Cb) {
          this.rec = { cb, el: null };
          observers.push(this.rec);
        }
        observe(el: Element) {
          this.rec.el = el;
        }
        disconnect() {}
      },
    );
    return observers;
  }
  const fake = () => {
    const engine = { setState: vi.fn(), setStill: vi.fn(), setRunning: vi.fn(), setYaw: vi.fn(), setQuiz: vi.fn(), feedback: vi.fn(), pick: vi.fn(() => null), dispose: vi.fn() };
    const create = vi.fn((_canvas: HTMLCanvasElement, _o: { onFail(): void }) => engine);
    return { engine, create, load: vi.fn(() => Promise.resolve({ createDioramaEngine: create })) };
  };
  const flush = () => act(async () => {});
  const state = sceneAt("coast", [{ fx: ["rain"] }], 1);

  it("chưa vào màn hình thì chưa tạo engine; vào thì tạo; ra thì gỡ và báo onSleep", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
    const io = stubIO();
    const f = fake();
    const onSleep = vi.fn();
    const onReady = vi.fn();
    render(<DioramaCanvas state={state} still={false} onFail={vi.fn()} onReady={onReady} onSleep={onSleep} load={f.load} />);
    await flush();
    expect(f.create).not.toHaveBeenCalled();
    act(() => io[0]!.cb([{ isIntersecting: true }]));
    await flush();
    expect(f.create).toHaveBeenCalledTimes(1);
    expect(onReady).toHaveBeenCalledTimes(1);
    act(() => io[0]!.cb([{ isIntersecting: false }]));
    await flush();
    expect(f.engine.dispose).toHaveBeenCalledTimes(1);
    expect(onSleep).toHaveBeenCalledTimes(1);
    // quay lại màn hình: dựng lại trên một canvas mới (canvas cũ đã mất context)
    act(() => io[0]!.cb([{ isIntersecting: true }]));
    await flush();
    expect(f.create).toHaveBeenCalledTimes(2);
    expect(f.create.mock.calls[1]![0]).not.toBe(f.create.mock.calls[0]![0]);
  });
});
