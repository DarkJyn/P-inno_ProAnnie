"use client";
/**
 * /gallery — thư viện hình EduKit (v3): 3 mục Dạng hình / Bộ tranh / Annie.
 * Dạng hình: lọc theo nhóm/kind, bước focus dùng chung, phóng to. QA: /gallery?kind=cycle&step=2, ?tab=pictures.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Renderer } from "@openuidev/react-lang";
import { VISUAL_KINDS, type VisualKind } from "@proannie/contracts";
import {
  AnnieAvatar,
  DIORAMA_DEMOS,
  EduThemeProvider,
  FocusStepProvider,
  PICTURE_CATEGORIES,
  PICTURE_KEYS,
  PictureGlyph,
  annieStates,
  edukitFixtures,
  edukitLibrary,
  type PictureCategory,
} from "@proannie/edukit";
import { Icon } from "@/stage/icons";

type Group = "all" | "math" | "language" | "nature";

export const KIND_META: Record<VisualKind, { name: string; pic: string; group: Exclude<Group, "all">; when: string }> = {
  counting: { name: "Đếm", pic: "apple", group: "math", when: "Đếm, cộng trừ trong phạm vi 10–20" },
  number_line: { name: "Tia số", pic: "frog", group: "math", when: "Nhảy bước trên tia số" },
  part_whole: { name: "Phần – tổng", pic: "candy", group: "math", when: "Tách – gộp một số thành hai phần" },
  equal_groups: { name: "Nhóm bằng nhau", pic: "orange", group: "math", when: "Chia đều, nhân là cộng lặp lại" },
  fraction: { name: "Phân số", pic: "cake", group: "math", when: "Một nửa, một phần tư cái bánh" },
  clock: { name: "Đồng hồ", pic: "clock", group: "math", when: "Xem giờ đúng, giờ rưỡi" },
  shapes: { name: "Hình khối", pic: "triangle", group: "math", when: "Tròn, vuông, tam giác, chữ nhật" },
  process_steps: { name: "Các bước", pic: "sprout", group: "nature", when: "Làm gì trước, làm gì sau" },
  cycle: { name: "Vòng tuần hoàn", pic: "rain", group: "nature", when: "Vòng đời, vòng tuần hoàn của nước" },
  labeled_scene: { name: "Gọi tên bộ phận", pic: "tree", group: "nature", when: "Bộ phận của cây, con vật, cơ thể" },
  compare: { name: "So sánh", pic: "stone", group: "nature", when: "Nhiều hơn – ít hơn, nặng – nhẹ" },
  timeline: { name: "Dòng thời gian", pic: "baby", group: "nature", when: "Bé lớn lên, sáng – trưa – tối" },
  phonics: { name: "Ghép vần", pic: "book", group: "language", when: "Âm đầu + vần + dấu thanh = tiếng (lớp 1)" },
  sorting: { name: "Phân loại", pic: "backpack", group: "nature", when: "Xếp đồ vật, con vật vào đúng nhóm" },
  measure: { name: "Đo – so dài ngắn", pic: "ruler", group: "math", when: "Dài – ngắn, cao – thấp, đo bằng ô" },
  pictograph: { name: "Biểu đồ tranh", pic: "apple", group: "math", when: "Đếm và so sánh nhiều nhất – ít nhất" },
  food_chain: { name: "Chuỗi thức ăn", pic: "grass", group: "nature", when: "Con gì ăn con gì" },
};

const GROUPS: { id: Group; label: string; pic?: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "math", label: "Toán", pic: "plus" },
  { id: "language", label: "Tiếng Việt", pic: "book" },
  { id: "nature", label: "Tự nhiên & cuộc sống", pic: "sprout" },
];

type Tab = "kinds" | "pictures" | "annie";
const TABS: { id: Tab; label: string; pic: string }[] = [
  { id: "kinds", label: "Dạng hình", pic: "book" },
  { id: "pictures", label: "Bộ tranh", pic: "crayon" },
  { id: "annie", label: "Annie", pic: "girl" },
];

const CATEGORY_NAME: Record<PictureCategory, string> = {
  animals: "Con vật",
  plants: "Cây cối",
  food: "Đồ ăn",
  things: "Đồ vật",
  weather: "Thời tiết & thiên nhiên",
  body: "Cơ thể & con người",
  vehicles: "Xe cộ",
  shapes: "Hình",
  symbols: "Ký hiệu",
};

const MAX_STEP = 6;

export function GalleryScreen() {
  const [tab, setTab] = useState<Tab>("kinds");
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

  // QA chụp màn hình: /gallery?kind=cycle&step=2, /gallery?tab=pictures (không bắt buộc).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const k = q.get("kind");
    if (k && (VISUAL_KINDS as readonly string[]).includes(k)) setKind(k as VisualKind);
    const st = Number(q.get("step"));
    if (Number.isInteger(st) && st > 0 && st <= MAX_STEP) setStep(st);
    const t = q.get("tab");
    if (t === "pictures" || t === "annie") setTab(t);
  }, []);

  const focus = step > 0 ? step : null;

  return (
    <EduThemeProvider>
      <main className="pa-gallery">
        <header className="pa-gallery-head">
          <Link href="/parents" className="pa-btn pa-btn--icon" aria-label="Về góc ba mẹ">
            <Icon name="back" />
          </Link>
          <h1>
            <span className="pa-gallery-badge" aria-hidden="true">
              <PictureGlyph name="crayon" size={40} />
            </span>
            Thư viện hình
          </h1>
          <p className="pa-gallery-sub">
            {VISUAL_KINDS.length} dạng hình · {PICTURE_KEYS.length} tranh vẽ tay
          </p>
        </header>

        <nav className="pa-tabs" role="tablist" aria-label="Mục thư viện">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" className="pa-tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              <PictureGlyph name={t.pic} size={36} />
              {t.label}
            </button>
          ))}
        </nav>

        {tab === "kinds" ? (
          <>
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
                <article key={k} className="pa-gcard" data-kind={k} data-group={KIND_META[k].group}>
                  <div className="pa-gcard-head">
                    <span className="pa-gcard-pic" aria-hidden="true">
                      <PictureGlyph name={KIND_META[k].pic} size={40} />
                    </span>
                    <div className="pa-gcard-titles">
                      <h2>
                        {KIND_META[k].name} <code>{k}</code>
                      </h2>
                      <p>{KIND_META[k].when}</p>
                    </div>
                    <button type="button" className="pa-btn pa-btn--icon" aria-label={`Phóng to ${KIND_META[k].name}`} onClick={() => setZoom(k)}>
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
            </div>

            <h2 className="pa-gallery-section">Sa bàn 3D theo từng địa hình</h2>
            <div className="pa-grid">
              {DIORAMA_DEMOS.map((d) => (
                <article key={d.title} className="pa-gcard" data-group="nature">
                  <div className="pa-gcard-head">
                    <div className="pa-gcard-titles">
                      <h2>{d.title}</h2>
                      <p>Chạm thẻ số để xem từng bước; kéo ngang để xoay.</p>
                    </div>
                  </div>
                  <div className="pa-gframe">
                    <FocusStepProvider step={focus}>
                      <Renderer response={d.program} library={edukitLibrary} />
                    </FocusStepProvider>
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : null}

        {tab === "pictures" ? (
          <div className="pa-sheets" data-kind="pictures">
            {(Object.keys(PICTURE_CATEGORIES) as PictureCategory[]).map((c) => (
              <section key={c} className="pa-sheet">
                <h2>
                  {CATEGORY_NAME[c] ?? c} <span>{Object.keys(PICTURE_CATEGORIES[c]).length}</span>
                </h2>
                <ul className="pa-picture-sheet">
                  {Object.keys(PICTURE_CATEGORIES[c]).map((k) => (
                    <li key={k}>
                      <PictureGlyph name={k} size={64} />
                      <code>{k}</code>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : null}

        {tab === "annie" ? (
          <article className="pa-gcard pa-gcard--annie" data-kind="annie">
            <div className="pa-annie-row">
              {annieStates.map((s) => (
                <figure key={s}>
                  <AnnieAvatar state={s} size={140} />
                  <figcaption>{s}</figcaption>
                </figure>
              ))}
            </div>
          </article>
        ) : null}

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
