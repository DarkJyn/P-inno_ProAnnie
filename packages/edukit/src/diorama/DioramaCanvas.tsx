/**
 * Khung nhìn 3D của Diorama: nạp động engine three.js sau khi mount, đẩy SceneState vào engine,
 * dừng vòng vẽ khi khuất màn hình, cho bé kéo để xoay nhẹ sa bàn.
 * Không dùng được 3D (không WebGL, engine nạp lỗi, mất context, máy quá chậm) → `onFail`, Diorama ở lại bản 2D.
 * File này KHÔNG import three (xem test diorama-no-static-three).
 */
import { createContext, useEffect, useRef, type PointerEvent, type ReactElement } from "react";
import type { DioramaEngine } from "./engine";
import type { SceneState } from "./state";

export type DioramaCanvasProps = { state: SceneState; still: boolean; onFail(): void; onReady(): void };

type EngineModule = { createDioramaEngine(canvas: HTMLCanvasElement, o: { onFail(): void }): DioramaEngine };
export type DioramaLoader = () => Promise<EngineModule>;

const defaultLoad: DioramaLoader = () => import("./engine");

/** Cho phép thay cách nạp engine (test dùng engine giả). Mặc định: import("./engine"). */
export const DioramaLoadContext = createContext<DioramaLoader | undefined>(undefined);

const MAX_YAW = 0.35;

let webglSeen = false;
/** Trình duyệt có WebGL không? Kết quả "có" được nhớ lại để không tạo context thử cho mỗi hình. */
export function canWebGL(): boolean {
  if (webglSeen) return true;
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") ?? c.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    // trả ngay context thử: trình duyệt chỉ cho một số ít context WebGL sống cùng lúc
    (gl as Partial<WebGLRenderingContext>).getExtension?.("WEBGL_lose_context")?.loseContext();
    webglSeen = true;
    return true;
  } catch {
    return false;
  }
}

export function DioramaCanvas({ state, still, onFail, onReady, load = defaultLoad }: DioramaCanvasProps & { load?: DioramaLoader }): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<DioramaEngine | null>(null);
  const latest = useRef({ state, still, onFail, onReady });
  latest.current = { state, still, onFail, onReady };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canWebGL()) {
      latest.current.onFail();
      return;
    }
    let dead = false;
    let cleanup = () => {};
    load()
      .then(({ createDioramaEngine }) => {
        if (dead) return;
        const engine = createDioramaEngine(canvas, { onFail: () => latest.current.onFail() });
        engineRef.current = engine;
        engine.setStill(latest.current.still);
        engine.setState(latest.current.state);

        let onScreen = true;
        const sync = () => engine.setRunning(onScreen && !document.hidden);
        const io =
          typeof IntersectionObserver !== "undefined"
            ? new IntersectionObserver((entries) => {
                onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
                sync();
              })
            : null;
        io?.observe(canvas);
        document.addEventListener("visibilitychange", sync);
        cleanup = () => {
          io?.disconnect();
          document.removeEventListener("visibilitychange", sync);
          engine.dispose();
        };
        latest.current.onReady();
      })
      .catch(() => {
        if (!dead) latest.current.onFail();
      });
    return () => {
      dead = true;
      engineRef.current = null;
      cleanup();
    };
  }, [load]);

  // sceneAt trả object mới mỗi lần render; chỉ báo engine khi nội dung thật sự đổi
  const stateKey = JSON.stringify(state);
  useEffect(() => {
    engineRef.current?.setState(latest.current.state);
  }, [stateKey]);
  useEffect(() => {
    engineRef.current?.setStill(still);
  }, [still]);

  const drag = useRef<{ id: number; x: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { id: e.pointerId, x: e.clientX };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    const width = e.currentTarget.clientWidth || 600;
    const yaw = ((e.clientX - drag.current.x) / width) * 1.2;
    engineRef.current?.setYaw(Math.max(-MAX_YAW, Math.min(MAX_YAW, yaw)));
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    engineRef.current?.setYaw(0); // engine tự lướt về giữa
  };

  return (
    <div className="ek-dio-view" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
