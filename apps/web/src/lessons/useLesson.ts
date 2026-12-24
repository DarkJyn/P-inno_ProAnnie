"use client";
/**
 * useLesson: thực hiện việc LessonPlayer giao (phát tiếng, cho Annie diễn, chạy hình) rồi báo lại cho nó.
 * Có `ear` thì bé nói được lệnh (mic chỉ xử lý lúc Annie chờ); không có, hoặc mic bị chặn, thì chỉ chạm. Mọi "đang làm mẫu" đều có chốt thời gian nên bài không kẹt khi 3D hỏng.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Lesson } from "@proannie/contracts";
import { ACTION_MS, SLOW, type AnnieMove } from "@/world/annieMoves";
import type { LessonCommand } from "./command";
import type { LessonEar } from "./ear";
import { advance, canHear, startLesson, type LessonEvent, type LessonTap, type PlayerState, type Turn } from "./player";
import { createLessonVoice, type LessonVoice } from "./voice";

const TICK_MS = 500;
const TAP_OF: Record<Exclude<LessonCommand, "none">, LessonTap> = { done: "star", help: "hand", again: "annie" };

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
  /** Annie đang xem bé vừa nói gì. */
  thinking: boolean;
  start(lesson: Lesson): void;
  /** Đã chọn bài nhưng còn chờ mở mic: màn chính chưa được nhận cú chạm món hay cốc. */
  isStarting(): boolean;
  tap(what: LessonTap): void;
  /** Ba mẹ đang mở tờ thông tin: Annie ngưng nói, không đếm im lặng, không nghe. Đóng lại thì nói lại câu dở. */
  setPaused(paused: boolean): void;
  /** Annie 3D hoặc LessonBoard làm mẫu xong. */
  moveEnded(cue: number): void;
}

const tokenOf = (s: PlayerState) => `${s.part}:${s.index}`;

export function useLesson({ world, voice, ear = null }: { world: boolean; voice?: LessonVoice; ear?: LessonEar | null }): LessonRun {
  const [state, setState] = useState<PlayerState | null>(null);
  const [line, setLine] = useState("");
  const [move, setMove] = useState<AnnieMove | null>(null);
  const [demo, setDemo] = useState<LessonDemo | null>(null);
  const [thinking, setThinking] = useState(false);
  const [paused, setPausedState] = useState(false);
  const paused$ = useRef(false);
  /** Câu đang nói, để đọc lại sau khi tạm dừng. */
  const speech = useRef<{ text: string; cue: number } | null>(null);
  const cur = useRef<PlayerState | null>(null);
  const ear$ = useRef(ear);
  ear$.current = ear;
  const greeted = useRef(false);
  const run = useRef(0);
  const starting = useRef(false);
  const voice$ = useRef<LessonVoice | null>(voice ?? null);

  const apply = useCallback((turn: Turn) => {
    const mine = run.current;
    cur.current = turn.state;
    for (const e of turn.effects) {
      if (e.type === "finish") {
        run.current++;
        cur.current = null;
        voice$.current?.stop();
        ear$.current?.close();
        setThinking(false);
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
        speech.current = { text: e.text, cue };
        if (!paused$.current) utter(e.text, cue);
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

  const utter = useCallback((text: string, cue: number) => {
    const mine = run.current;
    voice$.current?.say(text, () => {
      if (run.current === mine) send({ type: "audioEnded", cue });
    });
    // send ổn định (khai báo ngay dưới)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setPaused = useCallback(
    (next: boolean) => {
      if (paused$.current === next) return;
      paused$.current = next;
      setPausedState(next);
      const s = cur.current;
      if (!s) return;
      if (next) voice$.current?.stop();
      else if (!s.audioDone && speech.current?.cue === s.cue) utter(speech.current.text, s.cue);
    },
    [utter],
  );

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
      setThinking(false);
      const mine = run.current;
      const begin = (canTalk: boolean) => {
        starting.current = false;
        const greet = !greeted.current;
        greeted.current = true;
        apply(startLesson(lesson, greet, canTalk));
      };
      const ears = ear$.current;
      if (!ears) return begin(false);
      starting.current = true;
      // Chờ người lớn trả lời hộp xin mic rồi Annie mới mở lời, để lời chào không bị hộp thoại che mất.
      void ears
        .open({
          onThinking: (busy) => run.current === mine && setThinking(busy),
          onCommand: (cmd, token) => {
            if (cmd === "none" || run.current !== mine || !cur.current || tokenOf(cur.current) !== token) return;
            send({ type: "tap", what: TAP_OF[cmd] });
          },
        })
        .then((ok) => {
          if (run.current === mine) begin(ok);
        });
    },
    [apply, send],
  );

  const tap = useCallback((what: LessonTap) => send({ type: "tap", what }), [send]);
  const moveEnded = useCallback((cue: number) => send({ type: "demoEnded", cue }), [send]);
  const isStarting = useCallback(() => starting.current, []);

  // Không có 3D: tranh thay động tác, hết thời lượng thì coi như làm mẫu xong. Có 3D: chốt phòng khi cảnh không báo.
  useEffect(() => {
    if (!move) return;
    const ms = ACTION_MS[move.action] * (world ? SLOW * 2.5 : move.slow ? SLOW : 1);
    const timer = setTimeout(() => moveEnded(move.id), ms);
    return () => clearTimeout(timer);
  }, [move, world, moveEnded]);

  // Chỉ nghe khi Annie đã nói xong và đang chờ bé; câu nói gắn với bước hiện tại nên không đẩy nhầm bước sau.
  const token = !paused && state?.canTalk && canHear(state) ? tokenOf(state) : null;
  useEffect(() => ear$.current?.listen(token), [token]);

  const active = state !== null;
  useEffect(() => {
    if (!active) return;
    // Cộng đúng TICK_MS mỗi nhịp (không theo đồng hồ thật): tab ẩn hay máy ngủ thì im lặng không bị cộng dồn.
    const timer = setInterval(() => {
      if (!document.hidden && !paused$.current) send({ type: "tick", ms: TICK_MS });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [active, send]);

  useEffect(
    () => () => {
      run.current++;
      cur.current = null;
      voice$.current?.stop();
      ear$.current?.close();
    },
    [],
  );

  return { state, line, move, demo, thinking, start, isStarting, tap, moveEnded, setPaused };
}
