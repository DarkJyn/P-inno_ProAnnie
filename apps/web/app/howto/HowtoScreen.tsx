"use client";
/**
 * /howto — thử nghiệm domain mới: hướng dẫn thực tế từng bước có hình động, cho mọi lứa tuổi.
 * Hỏi "làm thế nào…" → xem thành phẩm → đi từng bước (hình được dựng dần, bước đang xem phát sáng).
 * Di chuột lên một bước để xem trước; di lên một bộ phận để thấy tên và bước lắp nó.
 * `?mock=1` ép bài mẫu; `?q=…` tự hỏi khi mở trang.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { HowtoStage } from "@/howto/HowtoStage";
import { MAX_HOWTO_QUESTION, type HowtoResponse } from "@/howto/schema";
import { speakLine, stopSpeaking } from "@/studio/speech";

const SUGGESTIONS = ["Lắp một chiếc xe đạp", "Gấp ngôi sao may mắn bằng giấy", "Làm bánh mì kẹp trứng", "Trồng cây vào chậu", "Thay bóng đèn"];
const AUTO_DELAY_MS = 900;
const NO_VOICE_STEP_MS = 4500;

type Status = { kind: "idle" } | { kind: "loading"; question: string } | { kind: "error"; message: string } | { kind: "ready"; data: HowtoResponse };

export function HowtoScreen() {
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [mock, setMock] = useState(false);
  /** null = pha thành phẩm. */
  const [step, setStep] = useState<number | null>(null);
  const [hoverStep, setHoverStep] = useState<number | null>(null);
  const [hoverPart, setHoverPart] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [voice, setVoice] = useState(true);
  const abort = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const guide = status.kind === "ready" ? status.data.guide : null;
  const total = guide?.steps.length ?? 0;

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const ask = useCallback(
    async (question: string, forceMock = mock) => {
      const q = question.trim().slice(0, MAX_HOWTO_QUESTION);
      if (!q) return;
      abort.current?.abort();
      const ctl = new AbortController();
      abort.current = ctl;
      stopSpeaking();
      clearTimer();
      setPlaying(false);
      setStep(null);
      setStatus({ kind: "loading", question: q });
      try {
        const res = await fetch(`/api/howto${forceMock ? "?mock=1" : ""}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: q }),
          signal: ctl.signal,
        });
        if (res.status === 429) throw new Error("Bạn hỏi hơi nhanh, đợi một chút rồi thử lại nhé.");
        if (!res.ok) throw new Error("Không tạo được hướng dẫn. Thử câu khác nhé.");
        const data = (await res.json()) as HowtoResponse;
        if (ctl.signal.aborted) return;
        setStatus({ kind: "ready", data });
      } catch (e) {
        if (ctl.signal.aborted) return;
        setStatus({ kind: "error", message: e instanceof Error ? e.message : String(e) });
      }
    },
    [mock],
  );

  // ?step=N (QA/chụp màn hình): nhảy tới bước N (1-based) khi hướng dẫn đầu tiên về
  const initialStep = useRef<number | null>(null);
  useEffect(() => {
    if (status.kind !== "ready" || initialStep.current === null) return;
    setStep(Math.min(initialStep.current, status.data.guide.steps.length) - 1);
    initialStep.current = null;
  }, [status]);

  // ?q= & ?mock=1
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const n = Number(p.get("step"));
    if (Number.isInteger(n) && n >= 1) initialStep.current = n;
    const m = p.get("mock") === "1";
    setMock(m);
    const q = p.get("q");
    if (q) {
      setDraft(q);
      void ask(q, m);
    }
    return () => {
      abort.current?.abort();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = useCallback(
    (next: number | null) => {
      stopSpeaking();
      clearTimer();
      setStep(next === null ? null : Math.max(0, Math.min(total - 1, next)));
    },
    [total],
  );

  // Tự chạy: đọc bước hiện tại rồi sang bước sau.
  useEffect(() => {
    if (!playing || !guide) return;
    const cur = step ?? -1;
    if (step === null) {
      timer.current = setTimeout(() => setStep(0), AUTO_DELAY_MS);
      return clearTimer;
    }
    const advance = () => {
      if (cur >= total - 1) setPlaying(false);
      else timer.current = setTimeout(() => setStep(cur + 1), AUTO_DELAY_MS);
    };
    const s = guide.steps[cur];
    const spoke = voice && speakLine(`Bước ${cur + 1}. ${s.title}. ${s.detail}`, { onEnd: advance });
    if (!spoke) timer.current = setTimeout(advance, NO_VOICE_STEP_MS);
    return () => {
      clearTimer();
      stopSpeaking();
    };
  }, [playing, step, guide, voice, total]);

  // Phím ← →
  useEffect(() => {
    if (!guide) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") {
        setPlaying(false);
        go(step === null ? 0 : step + 1);
      } else if (e.key === "ArrowLeft") {
        setPlaying(false);
        go(step === null || step === 0 ? null : step - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guide, step, go]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(draft);
  };

  const shownStep = hoverStep ?? step;
  /** Bước đã lắp bộ phận đang được di chuột (để sáng dòng tương ứng). */
  const partStep = guide && hoverPart ? guide.steps.findIndex((s) => s.show.includes(hoverPart)) : -1;

  return (
    <main className="ht-app">
      <header className="ht-top">
        <Link href="/" className="ht-back" aria-label="Về trang chính">
          ←
        </Link>
        <div>
          <h1>Hướng dẫn từng bước</h1>
          <p>Hỏi cách làm bất cứ việc gì, xem nó được dựng lên từng bước.</p>
        </div>
        <span className="ht-badge">Thử nghiệm</span>
      </header>

      <form className="ht-ask" onSubmit={onSubmit}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={MAX_HOWTO_QUESTION}
          placeholder="Ví dụ: Lắp một chiếc xe đạp như thế nào?"
          aria-label="Bạn muốn làm gì?"
        />
        <button type="submit" disabled={status.kind === "loading" || !draft.trim()}>
          {status.kind === "loading" ? "Đang vẽ…" : "Hướng dẫn"}
        </button>
      </form>
      <div className="ht-chips">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setDraft(s);
              void ask(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {status.kind === "idle" && (
        <section className="ht-empty">
          <p>Chọn một gợi ý hoặc gõ câu hỏi. Bạn sẽ thấy thành phẩm trước, rồi từng bộ phận được lắp vào theo đúng thứ tự.</p>
        </section>
      )}
      {status.kind === "loading" && (
        <section className="ht-empty is-loading" aria-live="polite">
          <span className="ht-spinner" aria-hidden="true" />
          <p>Đang soạn các bước và vẽ hình cho “{status.question}”…</p>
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
              <span className="ht-phase">{shownStep === null ? "Thành phẩm" : `Bước ${shownStep + 1}/${total}`}</span>
              <HowtoStage guide={guide} step={shownStep} hoverPart={hoverPart} onHoverPart={setHoverPart} />
            </div>
            <div className="ht-controls">
              <button type="button" onClick={() => { setPlaying(false); go(step === null || step === 0 ? null : step - 1); }} disabled={step === null} aria-label="Bước trước">
                ‹
              </button>
              <div className="ht-dots" role="tablist" aria-label="Các bước">
                <button type="button" role="tab" aria-selected={step === null} className={step === null ? "is-on" : ""} onClick={() => { setPlaying(false); go(null); }} aria-label="Thành phẩm">
                  ★
                </button>
                {guide.steps.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    role="tab"
                    aria-selected={step === i}
                    aria-label={`Bước ${i + 1}: ${s.title}`}
                    className={step === i ? "is-on" : step !== null && i < step ? "is-past" : ""}
                    onClick={() => { setPlaying(false); go(i); }}
                  />
                ))}
              </div>
              <button type="button" onClick={() => { setPlaying(false); go(step === null ? 0 : step + 1); }} disabled={step === total - 1} aria-label="Bước sau">
                ›
              </button>
              <button type="button" className="ht-play" onClick={() => {
                if (playing) { setPlaying(false); stopSpeaking(); return; }
                if (step === total - 1) setStep(null);
                setPlaying(true);
              }}>
                {playing ? "❚❚ Dừng" : step === null ? "▶ Bắt đầu" : "▶ Tự chạy"}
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
                    onClick={() => { setPlaying(false); setHoverStep(null); go(i); }}
                  >
                    <span className="ht-num">{step !== null && i < step ? "✓" : i + 1}</span>
                    <span className="ht-text">
                      <strong>{s.title}</strong>
                      {s.detail && <span>{s.detail}</span>}
                      {s.tip && <em>💡 {s.tip}</em>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </main>
  );
}
