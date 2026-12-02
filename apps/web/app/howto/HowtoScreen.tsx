"use client";
/**
 * /howto — "Làm theo Annie": hướng dẫn thực tế từng bước có hình động. Cùng thế giới 3D với /talk (design-system §12):
 * Annie đứng ở thanh đầu trang, nghĩ khi đang soạn bài và nói khi bài đang phát.
 * Chạy như một đoạn video tua được: vị trí `pos` ∈ [0, n) — phần nguyên = bước, đầu mỗi bước là chuyển cảnh
 * (bộ phận trượt vào / giấy biến hình), phần còn lại giữ hình trong lúc đọc lời. Kéo thanh tua để xem giữa chừng.
 * Không có ô gõ (bé chưa biết chữ): bé chạm thẻ gợi ý. `?mock=1` ép bài mẫu; `?q=…` tự hỏi khi mở trang; `?step=N` (1-based) hoặc `?at=4.2` nhảy tới vị trí (QA/chụp màn hình).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HowtoStage } from "@/howto/HowtoStage";
import { MAX_HOWTO_QUESTION, type HowtoResponse } from "@/howto/schema";
import { speakLine, stopSpeaking } from "@/studio/speech";
import { AnnieAvatar, EduThemeProvider, type AnnieState } from "@proannie/edukit";
import { Icon } from "@/stage/icons";
import { AnnieWorld } from "@/world/AnnieWorld";

const SUGGESTIONS = ["Lắp một chiếc xe đạp", "Gấp ngôi sao may mắn bằng giấy", "Làm bánh mì kẹp trứng", "Trồng cây vào chậu", "Thay bóng đèn"];
/** Phần đầu mỗi bước (theo đơn vị bước) dành cho chuyển cảnh. */
const TRANS = 0.4;
/** Thời lượng chuyển cảnh (giây). */
const TRANS_SEC = 1.3;

type Status = { kind: "idle" } | { kind: "loading"; question: string } | { kind: "error"; message: string } | { kind: "ready"; data: HowtoResponse };

/** Thời gian giữ hình sau chuyển cảnh khi không có giọng đọc (giây), theo độ dài chữ. */
const holdSec = (detail: string) => Math.min(7, 1.8 + detail.length * 0.035);

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function HowtoScreen() {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [mock, setMock] = useState(false);
  /** null = pha thành phẩm. */
  const [pos, setPosState] = useState<number | null>(null);
  const [hoverStep, setHoverStep] = useState<number | null>(null);
  const [hoverPart, setHoverPart] = useState<string | null>(null);
  const [playing, setPlayingState] = useState(false);
  const [voice, setVoice] = useState(true);
  const abort = useRef<AbortController | null>(null);
  const pos$ = useRef<number | null>(null);
  const goal$ = useRef(0);
  const playing$ = useRef(false);
  const speaking$ = useRef(false);
  const spokenStep$ = useRef(-1);
  const initial$ = useRef<number | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const [world, setWorld] = useState(false);

  const guide = status.kind === "ready" ? status.data.guide : null;
  const total = guide?.steps.length ?? 0;

  const setPos = (p: number | null) => {
    pos$.current = p;
    setPosState(p);
  };
  const setPlaying = (v: boolean) => {
    playing$.current = v;
    setPlayingState(v);
    if (!v) {
      speaking$.current = false;
      spokenStep$.current = -1;
      stopSpeaking();
    }
  };

  /** Nhảy tới bước i (null = thành phẩm) rồi tự chạy chuyển cảnh vào bước đó. */
  const go = useCallback(
    (i: number | null) => {
      setPlaying(false);
      if (i === null || total === 0) return setPos(null);
      const k = Math.max(0, Math.min(total - 1, i));
      const end = k + TRANS;
      goal$.current = end;
      setPos(prefersReducedMotion() ? end : k);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [total],
  );

  const ask = useCallback(
    async (question: string, forceMock = mock) => {
      const q = question.trim().slice(0, MAX_HOWTO_QUESTION);
      if (!q) return;
      abort.current?.abort();
      const ctl = new AbortController();
      abort.current = ctl;
      setPlaying(false);
      setPos(null);
      setStatus({ kind: "loading", question: q });
      try {
        const res = await fetch(`/api/howto${forceMock ? "?mock=1" : ""}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: q }),
          signal: ctl.signal,
        });
        if (res.status === 429) throw new Error("Bé hỏi hơi nhanh, đợi một chút rồi thử lại nhé.");
        if (!res.ok) throw new Error("Không tạo được hướng dẫn. Thử câu khác nhé.");
        const data = (await res.json()) as HowtoResponse;
        if (ctl.signal.aborted) return;
        setStatus({ kind: "ready", data });
      } catch (e) {
        if (ctl.signal.aborted) return;
        setStatus({ kind: "error", message: e instanceof Error ? e.message : String(e) });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mock],
  );

  // ?q= ?mock=1 ?step= ?at=
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const at = Number(p.get("at"));
    const n = Number(p.get("step"));
    if (p.get("at") !== null && Number.isFinite(at) && at >= 0) initial$.current = at;
    else if (Number.isInteger(n) && n >= 1) initial$.current = n - 1 + TRANS;
    const m = p.get("mock") === "1";
    setMock(m);
    const q = p.get("q");
    if (q) {
      void ask(q, m);
    }
    return () => {
      abort.current?.abort();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!guide || initial$.current === null) return;
    const p = Math.min(initial$.current, guide.steps.length - 0.001);
    goal$.current = p;
    setPos(p);
    initial$.current = null;
  }, [guide]);

  // Vòng lặp khung hình: chạy video / chạy nốt chuyển cảnh sau khi bấm bước.
  useEffect(() => {
    if (!guide) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = pos$.current;
      if (p !== null) {
        const k = Math.floor(p);
        const frac = p - k;
        if (playing$.current) {
          if (spokenStep$.current !== k) {
            spokenStep$.current = k;
            const s = guide.steps[k];
            speaking$.current =
              voice && !!s && speakLine(`${s.title}. ${s.detail}`, { onEnd: () => (speaking$.current = false) });
          }
          const s = guide.steps[k];
          const rate = frac < TRANS ? TRANS / TRANS_SEC : (1 - TRANS) / holdSec(s?.detail ?? "");
          let np = p + dt * rate;
          if (speaking$.current && np >= k + 1) np = k + 0.999; // chờ đọc xong
          if (np >= total) {
            np = total - 1 + TRANS;
            setPlaying(false);
          }
          setPos(np);
        } else if (p < goal$.current) {
          setPos(Math.min(goal$.current, p + (dt * TRANS) / TRANS_SEC));
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [guide, voice, total]);

  const step = pos === null ? null : Math.min(total - 1, Math.floor(pos));
  const rawT = pos === null || step === null ? 1 : (pos - step) / TRANS;
  // 3.4 − 3 = 0.39999… → coi như đã xong chuyển cảnh
  const t = rawT >= 0.999 ? 1 : Math.max(0, rawT);

  // Phím ← →
  useEffect(() => {
    if (!guide) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") go(step === null ? 0 : step + 1);
      else if (e.key === "ArrowLeft") go(step === null || step === 0 ? null : step - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guide, step, go]);

  const togglePlay = () => {
    if (playing) return setPlaying(false);
    const start = step === null || (step === total - 1 && t >= 1) ? 0 : (pos ?? 0);
    setPos(prefersReducedMotion() ? Math.floor(start) + TRANS : start);
    setPlaying(true);
  };

  const shown = hoverStep !== null ? { step: hoverStep, t: 1 } : { step, t };
  const partStep = guide && hoverPart ? guide.steps.findIndex((s) => s.show.includes(hoverPart)) : -1;

  const finished = !playing && step !== null && step === total - 1 && t >= 1;
  const annieState: AnnieState = status.kind === "loading" ? "thinking" : playing ? "speaking" : finished ? "happy" : "idle";

  return (
    <EduThemeProvider>
    <main className="ht-app" data-world={world ? "on" : "off"}>
      <AnnieWorld state={annieState} anchorRef={anchorRef} onReady={setWorld} />
      <header className="ht-top">
        <div className="ht-annie" ref={anchorRef}>
          <AnnieAvatar state={annieState} size={72} />
        </div>
        <div className="ht-bar">
          <Link href="/talk" className="ht-back" aria-label="Về với Annie">
            <Icon name="home" />
          </Link>
          <div className="ht-title">
            <h1>Làm theo Annie</h1>
            <p>Bé muốn làm gì? Annie chỉ từng bước nhé!</p>
          </div>
          <span className="ht-badge">Thử nghiệm</span>
        </div>
      </header>

      <div className="ht-chips">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={status.kind === "loading"}
            onClick={() => void ask(s)}
          >
            {s}
          </button>
        ))}
      </div>

      {status.kind === "idle" && (
        <section className="ht-empty">
          <p>Bé chạm một thẻ ở trên nhé. Annie cho xem thành phẩm trước, rồi chỉ từng động tác như một đoạn phim tua được.</p>
        </section>
      )}
      {status.kind === "loading" && (
        <section className="ht-empty is-loading" aria-live="polite">
          <span className="ht-spinner" aria-hidden="true" />
          <p>Annie đang soạn từng động tác và vẽ hình cho “{status.question}”…</p>
        </section>
      )}
      {status.kind === "error" && (
        <section className="ht-empty is-error" role="alert">
          <p>{status.message}</p>
        </section>
      )}

      {guide && status.kind === "ready" && (
        <section className="ht-result">
          <div className="ht-stagecard">
            <div className="ht-stagehead">
              <div>
                <h2>{guide.title}</h2>
                {guide.summary && <p>{guide.summary}</p>}
              </div>
              <span className="ht-source" title={status.data.model}>
                {status.data.source === "gemini" ? "Gemini vẽ" : status.data.fallback ? "Bài mẫu (Gemini lỗi)" : "Bài mẫu"}
              </span>
            </div>
            <div className="ht-canvas">
              <span className="ht-phase">{shown.step === null ? "Thành phẩm" : `Bước ${shown.step + 1}/${total}`}</span>
              <HowtoStage guide={guide} step={shown.step} t={shown.t} hoverPart={hoverPart} onHoverPart={setHoverPart} />
              {shown.step !== null && <p className="ht-caption">{guide.steps[shown.step].title}</p>}
            </div>

            <div className="ht-scrub">
              <input
                type="range"
                min={0}
                max={total}
                step={0.001}
                value={pos ?? 0}
                aria-label="Tua hướng dẫn"
                aria-valuetext={step === null ? "Thành phẩm" : `Bước ${step + 1}: ${guide.steps[step].title}`}
                onChange={(e) => {
                  setPlaying(false);
                  const v = Math.min(total - 0.001, Number(e.target.value));
                  goal$.current = v;
                  setPos(v);
                }}
                style={{ ["--ht-fill" as string]: `${(((pos ?? 0) / total) * 100).toFixed(2)}%` }}
              />
              <div className="ht-ticks" aria-hidden="true">
                {guide.steps.map((_, i) => (
                  <i key={i} style={{ left: `${(i / total) * 100}%` }} className={step !== null && i <= step ? "is-past" : ""} />
                ))}
              </div>
            </div>

            <div className="ht-controls">
              <button type="button" onClick={() => go(step === null || step === 0 ? null : step - 1)} disabled={step === null} aria-label="Bước trước">
                ‹
              </button>
              <button type="button" className="ht-play" onClick={togglePlay}>
                {playing ? "❚❚ Dừng" : step === null ? "▶ Xem cách làm" : "▶ Phát tiếp"}
              </button>
              <button type="button" onClick={() => go(step === null ? 0 : step + 1)} disabled={step === total - 1} aria-label="Bước sau">
                ›
              </button>
              <button type="button" className="ht-ghostbtn" onClick={() => go(null)} disabled={step === null}>
                ★ Thành phẩm
              </button>
              <label className="ht-voice">
                <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> Đọc to
              </label>
            </div>
          </div>

          <ol className="ht-steps" onPointerLeave={() => setHoverStep(null)}>
            {guide.steps.map((s, i) => {
              const cls = [
                "ht-step",
                step === i ? "is-current" : "",
                step !== null && i < step ? "is-done" : "",
                hoverStep === i || partStep === i ? "is-hover" : "",
              ].join(" ");
              return (
                <li key={i} className={cls}>
                  <button
                    type="button"
                    onPointerEnter={() => setHoverStep(i)}
                    onFocus={() => setHoverStep(i)}
                    onBlur={() => setHoverStep(null)}
                    onClick={() => {
                      setHoverStep(null);
                      go(i);
                    }}
                  >
                    <span className="ht-num">{step !== null && i < step ? "✓" : i + 1}</span>
                    <span className="ht-text">
                      <strong>{s.title}</strong>
                      {s.detail && <span>{s.detail}</span>}
                      {s.tip && <em>Mẹo: {s.tip}</em>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </main>
    </EduThemeProvider>
  );
}
