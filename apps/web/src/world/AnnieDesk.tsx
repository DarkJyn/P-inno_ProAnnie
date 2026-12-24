"use client";
/**
 * Bàn học 3D của Annie (spec 2026-12-24). Canvas phủ màn hình; three.js nạp động sau khi trang hiện.
 * Không có WebGL (máy yếu, jsdom, gói cảnh hỏng, mất context) thì `onReady(false)` và màn hình dùng nút thường.
 * Mỗi vật chạm được có một nút HTML trong suốt trùng chỗ: chỉ cho bàn phím và trình đọc màn hình
 * (CSS `pointer-events: none`, ngón tay chạm thẳng vào canvas để vật còn nhún).
 */
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { AnnieState } from "@proannie/edukit";
import type { AnnieMove } from "./annieMoves";
import type { CupMode, DeskHandle, DeskHotspot, DeskShot, DeskTap } from "./desk/types";

export const KEY_HOLD_MS = 1000;
/** Chừa quanh vật: ngón tay chạm sát mép vật không phải là chạm chỗ trống. */
const NEAR_PX = 16;
/** Kéo quá ngần này thì không phải một cú chạm. */
const DRAG_PX = 80;

/** Kết quả bé vừa chọn; `id` mới = vật phản hồi lại. */
export interface DeskAnswer {
  id: number;
  index: number;
  correct: boolean;
}

export interface AnnieDeskProps {
  shot: DeskShot;
  cup?: CupMode;
  annie: AnnieState;
  /** Động tác mẫu của bài làm. */
  move?: AnnieMove | null;
  onMoveEnd?: (id: number) => void;
  answer?: DeskAnswer | null;
  onTap?: (tap: DeskTap) => void;
  onDemoEnd?: (cue: number) => void;
  /** Chạm vào chỗ trống (không trúng vật nào). */
  onEmptyTap?: () => void;
  /** Số mới = chuông nhảy lên và reo một hồi. */
  ring?: number;
  /** true = bàn 3D đang chạy; false = không dùng được. */
  onReady?: (ok: boolean) => void;
  /** Đổi tên vật cho trình đọc màn hình; undefined = giữ tên của cảnh. */
  labelFor?: (tap: DeskTap) => string | undefined;
}

function canWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function AnnieDesk(props: AnnieDeskProps) {
  const { shot, cup = "off", annie, move = null, answer = null, ring = 0, labelFor } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const desk = useRef<DeskHandle | null>(null);
  const [spots, setSpots] = useState<DeskHotspot[]>([]);
  const latest = useRef(props);
  latest.current = props;
  const spots$ = useRef(spots);
  spots$.current = spots;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let down: { id: number; x: number; y: number; empty: boolean } | null = null;
    const bare = (x: number, y: number) =>
      spots$.current.length > 0 && !spots$.current.some((s) => x >= s.x - NEAR_PX && x <= s.x + s.w + NEAR_PX && y >= s.y - NEAR_PX && y <= s.y + s.h + NEAR_PX);
    const onDown = (e: PointerEvent) => {
      if (!down && e.button <= 0) down = { id: e.pointerId, x: e.clientX, y: e.clientY, empty: bare(e.clientX, e.clientY) };
    };
    const onUp = (e: PointerEvent) => {
      if (!down || down.id !== e.pointerId) return;
      const d = down;
      down = null;
      if (d.empty && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_PX) latest.current.onEmptyTap?.();
    };
    const onCancel = () => void (down = null);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
    };
  }, []);

  const playMove = () => {
    const m = latest.current.move;
    desk.current?.play(m?.action ?? null, m?.slow ?? false, () => m && latest.current.onMoveEnd?.(m.id));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canWebGL()) {
      latest.current.onReady?.(false);
      return;
    }
    let gone = false;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onReduce = () => desk.current?.setStill(!!reduce?.matches);
    const fail = () => {
      desk.current?.dispose();
      desk.current = null;
      if (gone) return;
      setSpots([]);
      latest.current.onReady?.(false);
    };
    void import("./desk/createDesk")
      .then(({ createDesk }) => {
        if (gone) return;
        const h = createDesk(canvas, {
          onTap: (tap) => latest.current.onTap?.(tap),
          onHotspots: (list) => !gone && setSpots(list),
          onDemoEnd: (cue) => latest.current.onDemoEnd?.(cue),
          onLost: fail,
        });
        desk.current = h;
        const p = latest.current;
        h.setStill(!!reduce?.matches);
        h.setAnnie(p.annie);
        h.setCup(p.cup ?? "off");
        h.show(p.shot);
        playMove();
        reduce?.addEventListener?.("change", onReduce);
        p.onReady?.(true);
      })
      .catch((e) => {
        console.error("[desk] không mở được bàn 3D", e);
        fail();
      });
    return () => {
      gone = true;
      reduce?.removeEventListener?.("change", onReduce);
      desk.current?.dispose();
      desk.current = null;
    };
    // chỉ dựng một lần; mọi giá trị mới đi qua các effect bên dưới
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => desk.current?.setAnnie(annie), [annie]);
  useEffect(() => desk.current?.setCup(cup), [cup]);
  // So theo nội dung: màn hình vẽ lại không được làm cảnh dàn lại.
  const shotKey = JSON.stringify(shot);
  useEffect(() => desk.current?.show(latest.current.shot), [shotKey]);
  const moveId = move?.id ?? null;
  useEffect(playMove, [moveId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ring) desk.current?.ringBell?.();
  }, [ring]);
  const answerId = answer?.id ?? null;
  useEffect(() => {
    const a = latest.current.answer;
    if (a) desk.current?.answer(a.index, a.correct);
  }, [answerId]);

  return (
    <>
      <canvas ref={canvasRef} className="dk-world" aria-hidden="true" />
      <div className="dk-spots">
        {spots.map((s) => (
          <button
            key={s.id}
            type="button"
            className="dk-spot"
            data-spot={s.id}
            aria-label={labelFor?.(s.tap) ?? s.label}
            style={{ left: s.x, top: s.y, width: s.w, height: s.h }}
            // Chìa khóa: ngón tay phải giữ (lõi 3D lo); bàn phím / trình đọc bấm là mở.
            onClick={() => latest.current.onTap?.(s.tap)}
          />
        ))}
      </div>
    </>
  );
}

/** Nút cho ba mẹ khi không có 3D: giữ một giây, hoặc Enter / phím cách từ bàn phím. */
export function HoldButton({ onHold, children, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & { onHold: () => void; children: ReactNode }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => cancel, []);
  return (
    <button
      type="button"
      {...rest}
      onPointerDown={() => {
        cancel();
        timer.current = setTimeout(onHold, KEY_HOLD_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      // detail = 0: kích hoạt bằng bàn phím hoặc trình đọc màn hình, không phải ngón tay.
      onClick={(e) => e.detail === 0 && onHold()}
    >
      {children}
    </button>
  );
}
