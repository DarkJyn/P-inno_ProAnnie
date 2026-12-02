"use client";
/**
 * LAB: phát lại một lượt hội thoại rảnh tay (ngủ → thức → bé nói → nghĩ → khung tạm → hình về → nhấn bước
 * → câu đố → ngủ) bằng component thật (AnnieAvatar, VisualStage/EduKit) để so sánh hiệu ứng "Trước" / "Mới".
 * Không gọi Gemini: kịch bản cố định, hình lấy từ fixture của EduKit, stream giả theo từng đoạn.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AnnieAvatar, EduThemeProvider, PictureGlyph, type AnnieState } from "@proannie/edukit";
import type { VisualKind } from "@proannie/contracts";
import { VisualStage } from "@/stage/VisualStage";
import { ILLUSTRATOR_FIXTURES } from "@/stage/illustratorAssets.generated";
import type { IllustrationState } from "@/stage/useIllustration";
import { createChime } from "@/voice/handsFree";

type Hf = "asleep" | "awake";
type Voice = "idle" | "listening" | "child" | "thinking" | "speaking";
type Phase = "empty" | "skeleton" | "streaming" | "done";

interface Demo {
  kind: VisualKind;
  label: string;
  question: string;
  steps: string[];
  answer: string[];
}

const DEMOS: Demo[] = [
  {
    kind: "cycle",
    label: "Vòng tuần hoàn (mưa)",
    question: "Annie ơi, vì sao trời mưa?",
    steps: ["Mặt Trời sưởi ấm nước", "Hơi nước bay lên", "Gặp lạnh thành mây", "Mây nặng, mưa rơi"],
    answer: ["Để Annie vẽ cho bé xem nhé!", "Mặt Trời sưởi ấm nước biển.", "Nước biến thành hơi, bay lên cao.", "Lên cao gặp lạnh, hơi nước thành mây.", "Mây nặng quá thì mưa rơi xuống!"],
  },
  {
    kind: "process_steps",
    label: "Các bước (hạt thành cây)",
    question: "Annie ơi, hạt lớn thành cây thế nào?",
    steps: ["Gieo hạt xuống đất", "Tưới nước", "Hạt nảy mầm", "Cây lớn lên"],
    answer: ["Mình cùng xem nhé!", "Đầu tiên, gieo hạt xuống đất.", "Rồi tưới nước mỗi ngày.", "Hạt nảy mầm xanh xanh.", "Và cây lớn lên thật cao!"],
  },
  {
    kind: "counting",
    label: "Đếm (3 + 2)",
    question: "Annie ơi, ba quả táo thêm hai quả là mấy?",
    steps: [],
    answer: ["Mình cùng đếm nhé!", "Đây là ba quả táo.", "Thêm hai quả nữa.", "Bé đếm cùng Annie nào!"],
  },
];

const T = {
  asleepHold: 1400,
  childSpeak: 2600,
  think: 900,
  skeleton: 1300,
  chunkChars: 14,
  chunkMs: 55,
  perSentence: 1500,
  quizHold: 2200,
};

class Aborted extends Error {}

export function PipelineLab() {
  const [fx, setFx] = useState(true);
  const [rm, setRm] = useState(false);
  const [demoIx, setDemoIx] = useState(0);
  const [realMic, setRealMic] = useState(false);

  const [hf, setHf] = useState<Hf>("asleep");
  const [voice, setVoice] = useState<Voice>("idle");
  const [phase, setPhase] = useState<Phase>("empty");
  const [childText, setChildText] = useState("");
  const [caption, setCaption] = useState("");
  const [captionKey, setCaptionKey] = useState(0);
  const [cut, setCut] = useState(false);
  const [wakeKey, setWakeKey] = useState(0);
  const [running, setRunning] = useState(false);
  const [ill, setIll] = useState<IllustrationState>({ text: "", isStreaming: false, error: null, seq: 0, retry: () => {} });
  const [focusStep, setFocusStep] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [quiz, setQuiz] = useState(false);

  const runRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const chimeRef = useRef<((k: "wake" | "sleep") => void) | null>(null);
  const simLevel = useRef(false);
  const micRef = useRef<{ stop(): void; level(): number } | null>(null);

  const demo = DEMOS[demoIx]!;

  // --- mức âm (0..1) → biến CSS --lvl, cập nhật mỗi khung hình (không qua React state)
  useEffect(() => {
    let raf = 0;
    let smooth = 0;
    const tick = (t: number) => {
      let target = 0;
      if (micRef.current) target = micRef.current.level();
      else if (simLevel.current) {
        // tiếng nói giả: âm tiết ~6 Hz, có quãng ngập ngừng
        const syl = Math.abs(Math.sin(t / 85));
        const phrase = Math.sin(t / 700) > -0.55 ? 1 : 0.1;
        target = Math.min(1, (0.25 + 0.75 * syl) * phrase * (0.75 + Math.random() * 0.25));
      }
      smooth += (target - smooth) * 0.35;
      rootRef.current?.style.setProperty("--lvl", smooth.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!realMic) {
      micRef.current?.stop();
      micRef.current = null;
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        const ctx = new AudioContext();
        const an = ctx.createAnalyser();
        an.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(an);
        const buf = new Float32Array(an.fftSize);
        micRef.current = {
          level() {
            an.getFloatTimeDomainData(buf);
            let s = 0;
            for (const v of buf) s += v * v;
            return Math.min(1, Math.sqrt(s / buf.length) * 9);
          },
          stop() {
            stream.getTracks().forEach((t) => t.stop());
            void ctx.close();
          },
        };
      } catch {
        setRealMic(false);
      }
    })();
    return () => {
      cancelled = true;
      micRef.current?.stop();
      micRef.current = null;
    };
  }, [realMic]);

  const reset = useCallback(() => {
    runRef.current++;
    simLevel.current = false;
    setRunning(false);
    setHf("asleep");
    setVoice("idle");
    setPhase("empty");
    setChildText("");
    setCaption("");
    setCut(false);
    setFocusStep(null);
    setLeaving(false);
    setQuiz(false);
    setIll({ text: "", isStreaming: false, error: null, seq: 0, retry: () => {} });
  }, []);

  const play = useCallback(async (pictureOnly = false) => {
    chimeRef.current ??= createChime();
    reset();
    const id = runRef.current;
    const wait = (ms: number) =>
      new Promise<void>((res, rej) => setTimeout(() => (runRef.current === id ? res() : rej(new Aborted())), ms));
    const d = DEMOS[demoIx]!;
    setRunning(true);
    try {
      if (pictureOnly) {
        setHf("awake");
        setVoice("thinking");
        await wait(300);
      } else {
      await wait(T.asleepHold);
      // 1. Thức dậy
      chimeRef.current?.("wake");
      setHf("awake");
      setWakeKey((k) => k + 1);
      setVoice("listening");
      await wait(500);
      // 2. Bé nói (vòng sóng theo mức âm)
      setVoice("child");
      simLevel.current = true;
      const words = d.question.split(" ");
      for (let i = 1; i <= words.length; i++) {
        setChildText(words.slice(0, i).join(" "));
        await wait(T.childSpeak / words.length);
      }
      simLevel.current = false;
      // 3. Gửi lượt → nghĩ
      setVoice("thinking");
      await wait(T.think);
      }
      // 4. Có plan (show_visual) → khung tạm theo kind, Annie bắt đầu nói
      setPhase("skeleton");
      setVoice("speaking");
      setCaption(d.answer[0]!);
      setCaptionKey((k) => k + 1);
      await wait(T.skeleton);
      // 5. Stream OpenUI Lang theo đoạn
      const full = ILLUSTRATOR_FIXTURES[d.kind];
      setPhase("streaming");
      for (let n = T.chunkChars; n < full.length + T.chunkChars; n += T.chunkChars) {
        setIll({ text: full.slice(0, n), isStreaming: true, error: null, seq: 1, retry: () => {} });
        await wait(T.chunkMs);
      }
      setIll({ text: full, isStreaming: false, error: null, seq: 1, retry: () => {} });
      setPhase("done");
      // 6. Annie giải thích từng bước (focus_step)
      for (let i = 1; i < d.answer.length; i++) {
        if (d.steps.length) setFocusStep(i);
        setCaption(d.answer[i]!);
        setCaptionKey((k) => k + 1);
        if (d.kind === "counting" && i === d.answer.length - 1) {
          // Annie đếm cùng bé: "chạm" lần lượt từng đồ vật (hiệu ứng nhảy + tia + số đếm)
          const items = Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>(".lab-stage .ek-group .ek-tap:not([disabled])") ?? []);
          for (const b of items) {
            b.click();
            await wait(480);
          }
        }
        await wait(T.perSentence);
      }
      setFocusStep(null);
      setCaption("Bé thử trả lời câu đố nhé!");
      setCaptionKey((k) => k + 1);
      setQuiz(true);
      await wait(1200);
      setVoice("listening");
      setCaption("");
      await wait(T.quizHold);
      // 7. Đi ngủ
      if (pictureOnly) return;
      chimeRef.current?.("sleep");
      setQuiz(false);
      setHf("asleep");
      setVoice("idle");
      setChildText("");
    } catch (e) {
      if (!(e instanceof Aborted)) throw e;
    } finally {
      if (runRef.current === id) setRunning(false);
    }
  }, [demoIx, reset]);

  /** Bé gọi "Annie ơi" khi Annie đang nói → cắt ngay. */
  const bargeIn = useCallback(() => {
    if (voice !== "speaking") return;
    runRef.current++;
    setRunning(false);
    setCut(true);
    setFocusStep(null);
    setVoice("listening");
    setTimeout(() => {
      setCaption("");
      setCut(false);
    }, fx ? 120 : 0);
  }, [voice, fx]);

  /** Đổi hình: hình cũ thoát nhanh rồi mới chạy lại. */
  const switchDemo = (ix: number) => {
    if (ix === demoIx) return;
    if (ill.text && fx) {
      setLeaving(true);
      setTimeout(() => {
        setDemoIx(ix);
        reset();
      }, 160);
    } else {
      setDemoIx(ix);
      reset();
    }
  };

  const annie: AnnieState = hf === "asleep" ? "idle" : voice === "child" || voice === "listening" ? "listening" : voice === "thinking" ? "thinking" : voice === "speaking" ? "speaking" : "idle";
  const status =
    hf === "asleep" ? "Gọi “Annie ơi” để nói chuyện" : voice === "child" ? "Annie đang nghe bé…" : voice === "thinking" ? "Đang nghĩ…" : voice === "speaking" ? "Đang nói…" : "Annie đang nghe…";

  return (
    <EduThemeProvider>
      <div ref={rootRef} className="lab" data-fx={fx ? "on" : "off"} data-rm={rm ? "on" : "off"} data-hf={hf} data-voice={voice} data-phase={phase} data-quiz={quiz ? "on" : "off"}>
        <header className="lab-bar">
          <a href="/parents" aria-label="Về góc ba mẹ">← Góc ba mẹ</a>
          <strong>Lab hiệu ứng luồng</strong>
          <div className="lab-seg" role="group" aria-label="So sánh">
            <button type="button" aria-pressed={!fx} onClick={() => setFx(false)}>Trước</button>
            <button type="button" aria-pressed={fx} onClick={() => setFx(true)}>Mới</button>
          </div>
          <select value={demoIx} onChange={(e) => switchDemo(Number(e.target.value))} aria-label="Loại hình">
            {DEMOS.map((d, i) => (
              <option key={d.kind} value={i}>{d.label}</option>
            ))}
          </select>
          <button type="button" className="lab-play" onClick={() => void play()}>{running ? "Phát lại" : "▶ Phát cả luồng"}</button>
          <button type="button" onClick={() => void play(true)}>▶ Chỉ hình</button>
          <button type="button" onClick={bargeIn} disabled={voice !== "speaking"}>Bé gọi “Annie ơi” (chen ngang)</button>
          <label><input type="checkbox" checked={rm} onChange={(e) => setRm(e.target.checked)} /> Giảm chuyển động</label>
          <label><input type="checkbox" checked={realMic} onChange={(e) => setRealMic(e.target.checked)} /> Vòng sóng theo mic thật</label>
        </header>

        <div className="lab-main">
          <aside className="lab-side">
            <div className="lab-annie" key={fx ? `w${wakeKey}` : "static"}>
              <span className="lab-ring" aria-hidden="true" />
              <span className="lab-burst" aria-hidden="true" />
              <AnnieAvatar state={annie} size={200} />
              <span className="lab-zz" aria-hidden="true">z<sup>z</sup></span>
            </div>
            <span className="lab-status" data-voice={voice} role="status">
              <i aria-hidden="true" />
              {status}
            </span>
            <div className="lab-bubbles" aria-live="polite">
              {childText && voice !== "speaking" ? <p className="lab-bubble lab-bubble--child" key={`c-${childText.length > 0}`}>{childText}</p> : null}
              {caption ? (
                <p className="lab-bubble" data-cut={cut || undefined} key={`a-${captionKey}`}>
                  {caption}
                </p>
              ) : null}
            </div>
          </aside>

          <main className="lab-stage" ref={stageRef} data-leaving={leaving || undefined}>
            <Traveler stageRef={stageRef} kind={demo.kind} step={focusStep} seq={ill.seq} enabled={fx} reduce={rm} />
            {phase === "skeleton" || (phase === "streaming" && fx && ill.text.length < 60) ? <Skeleton demo={demo} /> : null}
            <VisualStage illustration={ill} focusStep={focusStep} empty={<EmptyStage hf={hf} />} />
          </main>
        </div>

        <footer className="lab-legend">
          <b>Hiệu ứng nội dung:</b> phông nền loang màu · tiêu đề “viết ra” + vệt dạ quang · biểu tượng xoay bật · thẻ bước bật kiểu thạch ·
          cung mũi tên tự vẽ nối tiếp · bước đang nói nhảy lên + quầng sáng + tia lấp lánh + tô nhãn · bước xong đóng dấu ✓ · đồ vật rơi nảy tưng, đếm tới đâu nhảy tới đó ·
          đáp án lật vào · khi hỏi câu đố: khung đố toả sáng, hình chính dịu lại. Dùng “Chỉ hình” để xem nhanh.
        </footer>
      </div>
    </EduThemeProvider>
  );
}

function EmptyStage({ hf }: { hf: Hf }) {
  return (
    <div className="lab-empty">
      <p>{hf === "asleep" ? "Annie đang ngủ…" : "Bé hỏi Annie nhé!"}</p>
    </div>
  );
}

/** Khung tạm theo kind: ô bước có nhãn mờ (cycle/process_steps), vòng tròn rỗng (counting). */
function Skeleton({ demo }: { demo: Demo }) {
  return (
    <div className="lab-skel" data-kind={demo.kind} aria-hidden="true">
      <div className="lab-skel-title" />
      {demo.kind === "counting" ? (
        <div className="lab-skel-row">
          {[0, 1, 2].map((i) => <span key={i} className="lab-skel-dot" />)}
          <span className="lab-skel-op">+</span>
          {[0, 1].map((i) => <span key={i} className="lab-skel-dot" />)}
        </div>
      ) : (
        <div className={`lab-skel-row${demo.kind === "cycle" ? " lab-skel-row--cycle" : ""}`}>
          {demo.steps.map((s, i) => (
            <span key={s} className="lab-skel-tile">
              <span className="lab-skel-num">{i + 1}</span>
              <span className="lab-skel-label">{s}</span>
            </span>
          ))}
        </div>
      )}
      <div className="lab-skel-quiz" />
    </div>
  );
}

const TRAVELER_PICTURE: Partial<Record<VisualKind, string>> = { cycle: "water-drop", process_steps: "bee", timeline: "star" };

/**
 * Nhân vật nhỏ (giọt nước / chú ong) nhảy theo cung parabol tới thẻ bước Annie đang nói.
 * Đường bay = CSS offset-path tính từ vị trí thật của thẻ (.ek-tile[data-step]) trong sân khấu.
 */
function Traveler({
  stageRef,
  kind,
  step,
  seq,
  enabled,
  reduce,
}: {
  stageRef: React.RefObject<HTMLElement | null>;
  kind: VisualKind;
  step: number | null;
  seq: number;
  enabled: boolean;
  reduce: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [on, setOn] = useState(false);
  const picture = TRAVELER_PICTURE[kind];

  // Hình mới → nhân vật biến mất, lần nhấn bước đầu tiên sẽ rơi từ trên xuống.
  useEffect(() => {
    last.current = null;
    setOn(false);
  }, [seq, kind]);

  useEffect(() => {
    if (!enabled || !picture || step == null) return;
    const t = setTimeout(() => {
      const stage = stageRef.current;
      const node = el.current;
      const tile = stage?.querySelector<HTMLElement>(`.ek-tile[data-step="${step}"]`);
      if (!stage || !node || !tile) return;
      const s = stage.getBoundingClientRect();
      const r = tile.getBoundingClientRect();
      const to = { x: r.left + r.width / 2 - s.left + stage.scrollLeft, y: r.top - s.top + stage.scrollTop + 4 };
      const from = last.current ?? { x: to.x, y: Math.max(0, to.y - 220) };
      last.current = to;
      // cung bay: điểm điều khiển cao hơn điểm cao nhất ~90px (lần đầu: rơi thẳng)
      const cx = (from.x + to.x) / 2;
      const cy = Math.min(from.y, to.y) - (from.x === to.x ? 0 : 90);
      node.style.offsetPath = `path("M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}")`;
      setOn(true);
      const land = () => {
        const b = body.current;
        if (!b) return;
        b.removeAttribute("data-land");
        void b.offsetWidth; // chạy lại hiệu ứng đáp đất
        b.setAttribute("data-land", "");
      };
      if (reduce) {
        node.style.offsetDistance = "100%";
        return;
      }
      const anim = node.animate([{ offsetDistance: "0%" }, { offsetDistance: "100%" }], {
        duration: 700,
        easing: "cubic-bezier(0.45, 0.05, 0.4, 1)",
        fill: "forwards",
      });
      anim.onfinish = land;
    }, 60);
    return () => clearTimeout(t);
  }, [step, enabled, picture, reduce, stageRef]);

  if (!picture) return null;
  return (
    <div ref={el} className="lab-traveler" data-on={on || undefined} aria-hidden="true">
      <span ref={body} className="lab-traveler-body">
        <PictureGlyph name={picture} size={58} />
        <span className="lab-traveler-eyes">
          <i />
          <i />
        </span>
        <span className="lab-traveler-mouth" />
      </span>
    </div>
  );
}
