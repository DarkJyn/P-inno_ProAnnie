"use client";
/**
 * /studio — luồng chữ + giao diện riêng chứng minh OpenUI dùng được cho giáo dục.
 * Trái: gợi ý & cách hoạt động · Giữa: hội thoại chữ, hình OpenUI sống ngay trong câu trả lời · Phải: inspector (mã, số đo, kiểm chứng).
 * `?mock=1` ép kịch bản mẫu; `?q=…` tự hỏi khi mở trang (dùng để chụp màn hình/QA).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { AgeBand } from "@proannie/contracts";
import { AGE_BANDS } from "@proannie/contracts";
import { AnnieAvatar, EduThemeProvider, PictureGlyph } from "@proannie/edukit";
import { MAX_QUESTION_CHARS } from "@/studio/events";
import { Inspector } from "@/studio/Inspector";
import { SIcon } from "@/studio/StudioIcons";
import { annieVoiceName, stopSpeaking } from "@/studio/speech";
import { SUGGESTION_GROUPS } from "@/studio/suggestions";
import { TurnView } from "@/studio/TurnView";
import { useStudio } from "@/studio/useStudio";
import type { ParseSummary } from "@/studio/analyze";

const AGE_LABEL: Record<AgeBand, string> = { "4-5": "Mầm non", "5-6": "Mẫu giáo", lop1: "Lớp 1", lop2: "Lớp 2" };

const VOICE_KEY = "proannie.studio.voice";

const FLOW = [
  { n: 1, title: "Câu hỏi chữ", text: "Bé hoặc phụ huynh gõ câu hỏi." },
  { n: 2, title: "Kế hoạch hình", text: "Model chọn dạng hình và số liệu dạng JSON." },
  { n: 3, title: "OpenUI Lang", text: "Model chỉ viết vài dòng mã, không viết HTML." },
  { n: 4, title: "Giao diện sống", text: "EduKit dựng hình, câu đố, từng bước." },
];

export function StudioScreen() {
  const studio = useStudio();
  const { turns, busy, send, stop, recordQuiz, measure } = studio;
  const [age, setAge] = useState<AgeBand>("5-6");
  const [draft, setDraft] = useState("");
  const [mock, setMock] = useState(false);
  const [voice, setVoice] = useState(true);
  const [voiceName, setVoiceName] = useState<string | null | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [parses, setParses] = useState<Record<number, ParseSummary | null>>({});
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = turns.find((t) => t.id === selectedId) ?? turns[turns.length - 1] ?? null;
  const latest = turns[turns.length - 1] ?? null;
  const progress = latest ? `${latest.reply.length}:${latest.program.length}:${latest.stage}` : "";

  const ask = useCallback(
    (question: string) => {
      const id = send(question, age, { mock });
      if (id !== null) {
        stopSpeaking();
        setSelectedId(null);
        setDraft("");
        stick.current = true;
      }
    },
    [send, age, mock],
  );

  // Giọng Annie: nhớ lựa chọn bật/tắt, hiện tên giọng vi-VN đang dùng, dừng đọc khi rời trang.
  useEffect(() => {
    try {
      if (window.localStorage.getItem(VOICE_KEY) === "off") setVoice(false);
    } catch {
      /* localStorage bị chặn → giữ mặc định bật */
    }
    void annieVoiceName().then(setVoiceName);
    return stopSpeaking;
  }, []);

  const toggleVoice = useCallback((on: boolean) => {
    setVoice(on);
    if (!on) stopSpeaking();
    try {
      window.localStorage.setItem(VOICE_KEY, on ? "on" : "off");
    } catch {
      /* bỏ qua */
    }
  }, []);

  // QA / chụp màn hình: /studio?mock=1&q=Vì sao trời mưa?
  // setTimeout: StrictMode (dev) mount→unmount→mount sẽ huỷ timer đầu thay vì huỷ stream đã gửi.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const forced = q.get("mock") === "1";
    if (forced) setMock(true);
    const question = q.get("q")?.slice(0, MAX_QUESTION_CHARS);
    if (!question) return;
    const timer = window.setTimeout(() => send(question, "5-6", { mock: forced }), 0);
    return () => window.clearTimeout(timer);
  }, [send]);

  // Bám đáy khi nội dung đang stream, trừ khi người dùng cuộn lên đọc.
  useEffect(() => {
    const el = scroller.current;
    if (!el || !stick.current || turns.length === 0) return;
    el.scrollTop = el.scrollHeight;
  }, [progress, turns.length]);

  const onScroll = () => {
    const el = scroller.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    ask(draft);
  };

  const onParse = useCallback((id: number, summary: ParseSummary | null) => {
    setParses((p) => {
      const prev = p[id];
      if (prev === summary || JSON.stringify(prev) === JSON.stringify(summary)) return p;
      return { ...p, [id]: summary };
    });
  }, []);

  const onInspect = useCallback((id: number) => {
    setSelectedId(id);
    setInspectorOpen(true);
  }, []);

  const source = useMemo(() => {
    const t = [...turns].reverse().find((x) => x.source);
    if (!t) return null;
    return { live: t.source === "gemini", label: t.source === "gemini" ? `Gemini · ${t.model}` : t.fallback ? "Mẫu · Gemini lỗi" : "Kịch bản mẫu" };
  }, [turns]);

  return (
    <EduThemeProvider>
      <div className="st-app">
        <div className="st-bg" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="st-shell">
          <aside className="st-side" aria-label="Gợi ý và cách hoạt động">
            <div className="st-brand">
              <AnnieAvatar state={busy ? "thinking" : "idle"} size={72} />
              <div>
                <h1>Annie Studio</h1>
                <p>OpenUI × EduKit</p>
              </div>
            </div>

            <nav className="st-groups" aria-label="Câu hỏi gợi ý">
              {SUGGESTION_GROUPS.map((g) => (
                <section key={g.id}>
                  <h2>
                    <PictureGlyph name={g.pic} size={22} />
                    {g.label}
                  </h2>
                  <ul>
                    {g.items.map((s) => (
                      <li key={s.q}>
                        <button type="button" className="st-suggest" onClick={() => ask(s.q)} disabled={busy}>
                          <PictureGlyph name={s.pic} size={30} />
                          <span>{s.q}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </nav>

            <footer className="st-side-foot">
              <label className="st-switch">
                <input type="checkbox" role="switch" checked={mock} onChange={(e) => setMock(e.target.checked)} />
                <span className="st-switch-track" aria-hidden="true" />
                <span>
                  Kịch bản mẫu
                  <small>Chạy không cần mạng hay khóa API</small>
                </span>
              </label>
              <label className="st-switch">
                <input type="checkbox" role="switch" checked={voice} onChange={(e) => toggleVoice(e.target.checked)} />
                <span className="st-switch-track" aria-hidden="true" />
                <span>
                  Annie đọc to
                  <small>
                    {voiceName === undefined
                      ? "Trình duyệt này không hỗ trợ giọng đọc"
                      : voiceName === null
                        ? "Máy chưa có giọng tiếng Việt: Annie im lặng, hình vẫn chạy theo nhịp"
                        : `Giọng: ${voiceName}`}
                  </small>
                </span>
              </label>
              <div className="st-links">
                <Link href="/parents">Về góc ba mẹ</Link>
                <Link href="/talk">Trò chuyện bằng giọng</Link>
                <Link href="/gallery">Thư viện hình</Link>
              </div>
            </footer>
          </aside>

          <main className="st-main">
            <header className="st-topbar">
              <div>
                <p className="st-eyebrow">Phòng thí nghiệm</p>
                <h2>Hỏi bằng chữ, nhận lời giải sống</h2>
              </div>
              <div className="st-topbar-actions">
                <span className="st-source" data-live={source?.live || undefined} role="status">
                  <i aria-hidden="true" />
                  {source?.label ?? "Sẵn sàng"}
                </span>
                <button type="button" className="st-chip-btn" onClick={() => toggleVoice(!voice)} aria-pressed={voice} title={voiceName ? `Giọng: ${voiceName}` : undefined}>
                  <SIcon name={voice ? "volume" : "volume-off"} size={16} />
                  {voice ? "Annie đọc to" : "Đã tắt tiếng"}
                </button>
                <button type="button" className="st-chip-btn st-insp-toggle" onClick={() => setInspectorOpen(true)}>
                  <SIcon name="panel" size={16} />
                  Inspector
                </button>
              </div>
            </header>

            <div className="st-scroll" ref={scroller} onScroll={onScroll}>
              {turns.length === 0 ? (
                <Hero onAsk={ask} busy={busy} />
              ) : (
                <div className="st-feed">
                  {turns.map((t) => (
                    <TurnView
                      key={t.id}
                      turn={t}
                      selected={selected?.id === t.id}
                      latest={t.id === latest?.id}
                      voice={voice}
                      onInspect={onInspect}
                      onQuiz={recordQuiz}
                      onParse={onParse}
                      onMeasure={measure}
                    />
                  ))}
                </div>
              )}
            </div>

            <form className="st-composer" onSubmit={onSubmit}>
              <div className="st-ages" role="radiogroup" aria-label="Cấp học của bé">
                {AGE_BANDS.map((a) => (
                  <label key={a} data-on={age === a || undefined}>
                    <input type="radio" name="age" value={a} checked={age === a} onChange={() => setAge(a)} />
                    {AGE_LABEL[a]}
                  </label>
                ))}
              </div>
              <div className="st-input-row">
                <input
                  ref={inputRef}
                  className="st-input"
                  value={draft}
                  maxLength={MAX_QUESTION_CHARS}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Bé muốn hỏi gì nào? Ví dụ: Vì sao trời mưa?"
                  aria-label="Câu hỏi của bé"
                  autoComplete="off"
                  enterKeyHint="send"
                />
                {busy ? (
                  <button
                    type="button"
                    className="st-send st-send--stop"
                    onClick={() => {
                      stop();
                      stopSpeaking();
                    }}
                  >
                    <SIcon name="stop" size={18} />
                    Dừng
                  </button>
                ) : (
                  <button type="submit" className="st-send" disabled={!draft.trim()}>
                    Hỏi Annie
                    <SIcon name="send" size={18} />
                  </button>
                )}
              </div>
            </form>
          </main>

          <Inspector turn={selected} parse={selected ? (parses[selected.id] ?? null) : null} open={inspectorOpen} onClose={() => setInspectorOpen(false)} />
        </div>
        {inspectorOpen ? <button type="button" className="st-scrim" aria-label="Đóng inspector" onClick={() => setInspectorOpen(false)} /> : null}
      </div>
    </EduThemeProvider>
  );
}

function Hero({ onAsk, busy }: { onAsk: (q: string) => void; busy: boolean }) {
  const picks = SUGGESTION_GROUPS.flatMap((g) => g.items.slice(0, 2).map((s) => ({ ...s, group: g.label })));
  return (
    <section className="st-hero" aria-label="Bắt đầu">
      <div className="st-hero-art">
        <AnnieAvatar state="happy" size={150} />
      </div>
      <h2>Bé hỏi, Annie vẽ lời giải</h2>
      <p>
        Mỗi câu trả lời là một giao diện học tập được model viết bằng <strong>OpenUI Lang</strong>: vài dòng mã, hình hiện dần, bấm được, chạy từng bước.
      </p>

      <ul className="st-hero-grid">
        {picks.map((s) => (
          <li key={s.q}>
            <button type="button" className="st-hero-card" onClick={() => onAsk(s.q)} disabled={busy}>
              <PictureGlyph name={s.pic} size={46} />
              <span className="st-hero-q">{s.q}</span>
              <span className="st-hero-tag">{s.group}</span>
            </button>
          </li>
        ))}
      </ul>

      <ol className="st-flow" aria-label="Cách hoạt động">
        {FLOW.map((f) => (
          <li key={f.n}>
            <span className="st-flow-n">{f.n}</span>
            <strong>{f.title}</strong>
            <small>{f.text}</small>
          </li>
        ))}
      </ol>
    </section>
  );
}
