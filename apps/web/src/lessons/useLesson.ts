"use client";
/**
 * useLesson: thực hiện việc LessonPlayer giao (phát tiếng, cho Annie diễn, chạy hình) rồi báo lại cho nó.
 * Không mở mic, không gọi mạng. Mọi "đang làm mẫu" đều có chốt thời gian nên bài không kẹt khi 3D hỏng.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Lesson } from "@proannie/contracts";
import { ACTION_MS, SLOW } from "@/world/annieMoves";
import type { AnnieMove } from "@/world/AnnieWorld";
import { advance, startLesson, type LessonEvent, type LessonTap, type PlayerState, type Turn } from "./player";
import { createLessonVoice, type LessonVoice } from "./voice";

const TICK_MS = 500;

export interface LessonDemo {
  slow: boolean;
  cue: number;
}

export interface LessonRun {
  /** null = không có bài nào đang chạy. */
  state: PlayerState | null;
  /** Câu Annie vừa nói (phụ đề cho người lớn). */
  line: string;
  move: AnnieMove | null;
  /** Lần làm mẫu bằng hình gấp giấy đang chạy (LessonBoard). */
  demo: LessonDemo | null;
  start(lesson: Lesson): void;
  tap(what: LessonTap): void;
  /** Annie 3D hoặc LessonBoard làm mẫu xong. */
  moveEnded(cue: number): void;
}

export function useLesson({ world, voice }: { world: boolean; voice?: LessonVoice }): LessonRun {
  const [state, setState] = useState<PlayerState | null>(null);
  const [line, setLine] = useState("");
  const [move, setMove] = useState<AnnieMove | null>(null);
  const [demo, setDemo] = useState<LessonDemo | null>(null);
  const cur = useRef<PlayerState | null>(null);
  const greeted = useRef(false);
  const run = useRef(0);
  const voice$ = useRef<LessonVoice | null>(voice ?? null);

  const apply = useCallback((turn: Turn) => {
    const mine = run.current;
    cur.current = turn.state;
    for (const e of turn.effects) {
      if (e.type === "finish") {
        run.current++;
        cur.current = null;
        voice$.current?.stop();
        setMove(null);
        setDemo(null);
        setLine("");
        setState(null);
        return;
      }
      if (e.type === "speak") {
        const { cue } = e;
        setLine(e.text);
        setDemo(null);
        if (turn.state.phase === "asleep") setMove({ action: "sleep", slow: false, id: cue });
        voice$.current!.say(e.text, () => {
          if (run.current === mine) send({ type: "audioEnded", cue });
        });
      } else {
        const { show } = turn.state.lesson.steps[e.step]!;
        if (show.type === "annie") setMove({ action: show.action, slow: e.slow, id: e.cue });
        else {
          setMove(null);
          setDemo({ slow: e.slow, cue: e.cue });
        }
      }
    }
    setState(turn.state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = useCallback(
    (ev: LessonEvent) => {
      if (cur.current) apply(advance(cur.current, ev));
    },
    [apply],
  );

  const start = useCallback(
    (lesson: Lesson) => {
      run.current++;
      voice$.current ??= createLessonVoice();
      voice$.current.stop();
      setMove(null);
      setDemo(null);
      const greet = !greeted.current;
      greeted.current = true;
      apply(startLesson(lesson, greet));
    },
    [apply],
  );

  const tap = useCallback((what: LessonTap) => send({ type: "tap", what }), [send]);
  const moveEnded = useCallback((cue: number) => send({ type: "demoEnded", cue }), [send]);

  // Không có 3D: tranh thay động tác, hết thời lượng thì coi như làm mẫu xong. Có 3D: chốt phòng khi cảnh không báo.
  useEffect(() => {
    if (!move) return;
    const ms = ACTION_MS[move.action] * (world ? SLOW * 2.5 : move.slow ? SLOW : 1);
    const timer = setTimeout(() => moveEnded(move.id), ms);
    return () => clearTimeout(timer);
  }, [move, world, moveEnded]);

  const active = state !== null;
  useEffect(() => {
    if (!active) return;
    // Cộng đúng TICK_MS mỗi nhịp (không theo đồng hồ thật): tab ẩn hay máy ngủ thì im lặng không bị cộng dồn.
    const timer = setInterval(() => {
      if (!document.hidden) send({ type: "tick", ms: TICK_MS });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [active, send]);

  useEffect(
    () => () => {
      run.current++;
      cur.current = null;
      voice$.current?.stop();
    },
    [],
  );

  return { state, line, move, demo, start, tap, moveEnded };
}
