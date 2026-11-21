"use client";
/** /gallery — mọi fixture EduKit (design-system §7.5): lọc theo nhóm/kind, bước focus dùng chung, phóng to. */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Renderer } from "@openuidev/react-lang";
import { VISUAL_KINDS, type VisualKind } from "@proannie/contracts";
import {
  AnnieAvatar,
  EduThemeProvider,
  FocusStepProvider,
  PICTURE_KEYS,
  PictureGlyph,
  annieStates,
  edukitFixtures,
  edukitLibrary,
} from "@proannie/edukit";
import { Icon } from "@/stage/icons";

type Group = "all" | "math" | "nature";

export const KIND_META: Record<VisualKind, { name: string; pic: string; group: Exclude<Group, "all"> }> = {
  counting: { name: "Đếm", pic: "apple", group: "math" },
  number_line: { name: "Tia số", pic: "frog", group: "math" },
  part_whole: { name: "Phần – tổng", pic: "candy", group: "math" },
  equal_groups: { name: "Nhóm bằng nhau", pic: "orange", group: "math" },
  fraction: { name: "Phân số", pic: "cake", group: "math" },
  clock: { name: "Đồng hồ", pic: "clock", group: "math" },
  shapes: { name: "Hình khối", pic: "triangle", group: "math" },
  process_steps: { name: "Các bước", pic: "sprout", group: "nature" },
  cycle: { name: "Vòng tuần hoàn", pic: "rain", group: "nature" },
  labeled_scene: { name: "Gọi tên bộ phận", pic: "tree", group: "nature" },
  compare: { name: "So sánh", pic: "stone", group: "nature" },
  timeline: { name: "Dòng thời gian", pic: "baby", group: "nature" },
};

const GROUPS: { id: Group; label: string; pic?: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "math", label: "Toán", pic: "plus" },
  { id: "nature", label: "Tự nhiên", pic: "sprout" },
];

const MAX_STEP = 6;

export function GalleryScreen() {
  const [group, setGroup] = useState<Group>("all");
  const [kind, setKind] = useState<VisualKind | "any">("any");
  const [step, setStep] = useState(0); // 0 = không focus
  const [zoom, setZoom] = useState<VisualKind | null>(null);

  const kinds = useMemo(
    () => VISUAL_KINDS.filter((k) => (group === "all" || KIND_META[k].group === group) && (kind === "any" || k === kind)),
    [group, kind],
  );

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setZoom(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);

  // QA chụp màn hình: /gallery?kind=cycle&step=2 (không bắt buộc).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const k = q.get("kind");
    if (k && (VISUAL_KINDS as readonly string[]).includes(k)) setKind(k as VisualKind);
    const st = Number(q.get("step"));
    if (Number.isInteger(st) && st > 0 && st <= MAX_STEP) setStep(st);
  }, []);

  const focus = step > 0 ? step : null;

  return (
    <EduThemeProvider>
      <main className="pa-gallery">
        <header className="pa-gallery-head">
          <Link href="/talk" className="pa-btn pa-btn--icon" aria-label="Quay lại trò chuyện">
            <Icon name="back" />
          </Link>
          <h1>Thư viện hình</h1>
        </header>

        <div className="pa-toolbar">
          <div className="pa-filters" role="group" aria-label="Lọc theo nhóm">
            {GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                className="pa-btn"
                aria-pressed={group === g.id}
                onClick={() => {
                  setGroup(g.id);
                  setKind("any");
                }}
              >
                {g.pic ? <PictureGlyph name={g.pic} size={28} /> : null}
                {g.label}
              </button>
            ))}
          </div>
          <label className="pa-kind">
            Dạng hình
            <select value={kind} onChange={(e) => setKind(e.target.value as VisualKind | "any")}>
              <option value="any">Tất cả</option>
              {VISUAL_KINDS.filter((k) => group === "all" || KIND_META[k].group === group).map((k) => (
                <option key={k} value={k}>
                  {KIND_META[k].name} ({k})
                </option>
              ))}
            </select>
          </label>
          <div className="pa-stepper" role="group" aria-label="Bước đang focus">
            <button type="button" className="pa-btn pa-btn--icon" aria-label="Bước trước" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
              <Icon name="minus" />
            </button>
            <output aria-live="polite">{step === 0 ? "Không focus" : `Bước ${step}`}</output>
            <button type="button" className="pa-btn pa-btn--icon" aria-label="Bước sau" disabled={step >= MAX_STEP} onClick={() => setStep((s) => Math.min(MAX_STEP, s + 1))}>
              <Icon name="plus" />
            </button>
          </div>
        </div>

        <div className="pa-grid">
          {kinds.map((k) => (
            <article key={k} className="pa-gcard" data-kind={k}>
              <div className="pa-gcard-head">
                <PictureGlyph name={KIND_META[k].pic} size={32} />
                <h2>
                  {KIND_META[k].name} <code>{k}</code>
                </h2>
                <button type="button" className="pa-btn pa-btn--icon pa-btn--ghost" aria-label={`Phóng to ${KIND_META[k].name}`} onClick={() => setZoom(k)}>
                  <Icon name="expand" />
                </button>
              </div>
              <div className="pa-gframe">
                <FocusStepProvider step={focus}>
                  <Renderer key={k} response={edukitFixtures[k]} library={edukitLibrary} />
                </FocusStepProvider>
              </div>
            </article>
          ))}
          {group === "all" && kind === "any" ? (
            <article className="pa-gcard" data-kind="annie">
              <div className="pa-gcard-head">
                <h2>Annie · 5 trạng thái</h2>
              </div>
              <div className="pa-annie-row">
                {annieStates.map((s) => (
                  <figure key={s}>
                    <AnnieAvatar state={s} size={110} />
                    <figcaption>{s}</figcaption>
                  </figure>
                ))}
              </div>
            </article>
          ) : null}
          {group === "all" && kind === "any" ? (
            <article className="pa-gcard pa-gcard--full" data-kind="pictures">
              <div className="pa-gcard-head">
                <h2>
                  Thư viện tranh <code>{PICTURE_KEYS.length} khoá</code>
                </h2>
              </div>
              <ul className="pa-picture-sheet">
                {PICTURE_KEYS.map((k) => (
                  <li key={k}>
                    <PictureGlyph name={k} size={56} />
                    <code>{k}</code>
                  </li>
                ))}
              </ul>
            </article>
          ) : null}
        </div>

        {zoom ? (
          <div className="pa-modal" role="dialog" aria-modal="true" aria-label={KIND_META[zoom].name} onClick={() => setZoom(null)}>
            <div className="pa-modal-card pa-modal-card--wide" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="pa-btn pa-btn--icon pa-modal-close" aria-label="Đóng" onClick={() => setZoom(null)} autoFocus>
                <Icon name="close" />
              </button>
              <FocusStepProvider step={focus}>
                <Renderer key={zoom} response={edukitFixtures[zoom]} library={edukitLibrary} />
              </FocusStepProvider>
            </div>
          </div>
        ) : null}
      </main>
    </EduThemeProvider>
  );
}
