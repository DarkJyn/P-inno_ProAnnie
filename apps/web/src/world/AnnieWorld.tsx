"use client";
/**
 * Lớp nền 3D toàn màn hình: Annie + thế giới đất sét (v4). Annie đứng vừa khung `anchorRef` do CSS đặt.
 * three.js nạp động sau khi trang hiện → không chặn lần vẽ đầu; không có WebGL (máy yếu, jsdom, mất context)
 * thì `onReady(false)` và màn hình dùng lại Annie SVG như trước.
 */
import { useEffect, useRef, type RefObject } from "react";
import type { AnnieAction } from "@proannie/contracts";
import type { AnnieState } from "@proannie/edukit";
import type { AnnieWorldHandle } from "./annieScene";

/** Một lần làm mẫu; `id` mới = làm lại từ đầu dù cùng động tác. */
export interface AnnieMove {
  action: AnnieAction;
  slow: boolean;
  id: number;
}

export interface AnnieWorldProps {
  state: AnnieState;
  anchorRef: RefObject<HTMLElement | null>;
  /** true = cảnh 3D đang chạy; false = không dùng được, hãy hiện Annie SVG. */
  onReady?: (ok: boolean) => void;
  move?: AnnieMove | null;
  onMoveEnd?: (id: number) => void;
}

function canWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function AnnieWorld({ state, anchorRef, onReady, move = null, onMoveEnd }: AnnieWorldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<AnnieWorldHandle | null>(null);
  const state$ = useRef(state);
  const onReady$ = useRef(onReady);
  onReady$.current = onReady;
  state$.current = state;
  const move$ = useRef(move);
  move$.current = move;
  const onMoveEnd$ = useRef(onMoveEnd);
  onMoveEnd$.current = onMoveEnd;
  const playMove = () => {
    const m = move$.current;
    handle.current?.play(m?.action ?? null, m?.slow ?? false, () => m && onMoveEnd$.current?.(m.id));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canWebGL()) {
      onReady$.current?.(false);
      return;
    }
    let dead = false;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onReduce = () => handle.current?.setStill(!!reduce?.matches);
    void import("./annieScene")
      .then(({ createAnnieWorld }) => {
        if (dead) return;
        const h = createAnnieWorld(canvas, { onLost: () => onReady$.current?.(false) });
        handle.current = h;
        h.setAnchor(anchorRef.current);
        h.setState(state$.current);
        playMove();
        h.setStill(!!reduce?.matches);
        reduce?.addEventListener?.("change", onReduce);
        onReady$.current?.(true);
      })
      .catch(() => onReady$.current?.(false));
    return () => {
      dead = true;
      reduce?.removeEventListener?.("change", onReduce);
      handle.current?.dispose();
      handle.current = null;
    };
  }, [anchorRef]);

  useEffect(() => {
    handle.current?.setState(state);
  }, [state]);

  const moveId = move?.id ?? null;
  useEffect(playMove, [moveId]); // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={canvasRef} className="pa-world" aria-hidden="true" />;
}
