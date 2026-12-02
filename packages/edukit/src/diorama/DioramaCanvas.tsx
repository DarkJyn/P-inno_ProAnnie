/**
 * Khung nhìn 3D của Diorama: nạp động engine three.js sau khi mount, đẩy SceneState vào engine,
 * dừng vòng vẽ khi khuất màn hình, cho bé kéo để xoay nhẹ sa bàn.
 * Không dùng được 3D (không WebGL, engine nạp lỗi, mất context, máy quá chậm) → `onFail`, Diorama ở lại bản 2D.
 * File này KHÔNG import three (xem test diorama-no-static-three).
 */
import { createContext, useEffect, useRef, useState, type PointerEvent, type ReactElement } from "react";
import type { DioramaEngine } from "./engine";
import type { SceneState } from "./state";
import { dioramaSlots } from "./slots";

export type DioramaCanvasProps = {
  state: SceneState;
  still: boolean;
  onFail(): void;
  onReady(): void;
  /** Sa bàn ra khỏi màn hình (hoặc chưa tới lượt): engine đã được gỡ, hãy hiện bản 2D cho tới lần onReady sau. */
  onSleep?(): void;
  /** Câu đố "chạm vào vật": các vật đang chạm được (engine vẽ vòng sáng lên chúng); null = không có câu đố lúc này. */
  quizTargets?: readonly string[] | null;
  /** Bé chạm (không phải kéo) trúng một vật trong `quizTargets`. */
  onPick?(target: string): void;
  /** Phản hồi cho lần chạm gần nhất; `n` tăng mỗi lần để chạm lại cùng một vật vẫn được diễn. */
  feedback?: { target: string; ok: boolean; n: number } | null;
};

type EngineModule = { createDioramaEngine(canvas: HTMLCanvasElement, o: { onFail(): void }): DioramaEngine };
export type DioramaLoader = () => Promise<EngineModule>;

const defaultLoad: DioramaLoader = () => import("./engine");

/** Cho phép thay cách nạp engine (test dùng engine giả). Mặc định: import("./engine"). */
export const DioramaLoadContext = createContext<DioramaLoader | undefined>(undefined);

const MAX_YAW = 0.35;
/** Con trỏ xê dịch quá mức này (px) thì là kéo để xoay, không phải chạm. */
const TAP_SLOP = 6;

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

export function DioramaCanvas({
  state,
  still,
  onFail,
  onReady,
  onSleep,
  quizTargets = null,
  onPick,
  feedback = null,
  load = defaultLoad,
}: DioramaCanvasProps & { load?: DioramaLoader }): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<DioramaEngine | null>(null);
  const latest = useRef({ state, still, onFail, onReady, onSleep, quizTargets, onPick });
  latest.current = { state, still, onFail, onReady, onSleep, quizTargets, onPick };

  // Chỉ chạy 3D khi sa bàn đang ở trong màn hình và còn chỗ (trang nhiều hình như Thư viện, Studio).
  // Không có IntersectionObserver (trình duyệt cũ, jsdom) thì coi như luôn trong màn hình.
  const hostRef = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(typeof IntersectionObserver === "undefined");
  // mỗi lần dựng lại dùng một <canvas> mới: canvas cũ đã bị thu hồi context khi gỡ engine
  const [gen, setGen] = useState(0);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const host = hostRef.current;
    if (!host) return;
    const owner = {};
    let retry: ReturnType<typeof setInterval> | null = null;
    let awake = false;
    const stopRetry = () => {
      if (retry) clearInterval(retry);
      retry = null;
    };
    const wake = () => {
      if (!dioramaSlots.tryAcquire(owner)) return false;
      stopRetry();
      awake = true;
      setLive(true);
      return true;
    };
    const io = new IntersectionObserver((entries) => {
      const visible = entries[entries.length - 1]?.isIntersecting ?? false;
      if (visible) {
        if (!awake && !wake() && !retry) retry = setInterval(wake, 800);
      } else {
        stopRetry();
        dioramaSlots.release(owner);
        if (awake) {
          awake = false;
          setLive(false);
          setGen((g) => g + 1);
          latest.current.onSleep?.();
        }
      }
    });
    // quan sát khối .ek-dio (khung canvas bị thu nhỏ 1px khi đang ở bản 2D)
    io.observe(host.closest(".ek-dio") ?? host);
    return () => {
      io.disconnect();
      stopRetry();
      dioramaSlots.release(owner);
    };
  }, []);

  useEffect(() => {
    if (!live) return;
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
        // gán cleanup ngay: nếu các lệnh dưới ném lỗi thì engine vẫn được gỡ
        cleanup = () => engine.dispose();
        engine.setStill(latest.current.still);
        engine.setState(latest.current.state);
        engine.setQuiz(latest.current.quizTargets ? [...latest.current.quizTargets] : null);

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
  }, [load, live, gen]);

  // sceneAt trả object mới mỗi lần render; chỉ báo engine khi nội dung thật sự đổi
  const stateKey = JSON.stringify(state);
  useEffect(() => {
    engineRef.current?.setState(latest.current.state);
  }, [stateKey]);
  useEffect(() => {
    engineRef.current?.setStill(still);
  }, [still]);
  const quizKey = quizTargets ? quizTargets.join(",") : null;
  useEffect(() => {
    const t = latest.current.quizTargets;
    engineRef.current?.setQuiz(t ? [...t] : null);
  }, [quizKey]);
  useEffect(() => {
    if (feedback) engineRef.current?.feedback(feedback.target, feedback.ok);
    // chỉ diễn lại khi có lần chạm mới (n đổi)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedback?.n]);

  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) > TAP_SLOP) drag.current.moved = true;
    if (!drag.current.moved) return;
    const width = e.currentTarget.clientWidth || 600;
    const yaw = ((e.clientX - drag.current.x) / width) * 1.2;
    engineRef.current?.setYaw(Math.max(-MAX_YAW, Math.min(MAX_YAW, yaw)));
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    const tapped = !drag.current.moved && e.type === "pointerup";
    drag.current = null;
    engineRef.current?.setYaw(0); // engine tự lướt về giữa
    if (tapped) {
      const target = engineRef.current?.pick(e.clientX, e.clientY);
      if (target) latest.current.onPick?.(target);
    }
  };

  return (
    <div ref={hostRef} className="ek-dio-view" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <canvas key={gen} ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
