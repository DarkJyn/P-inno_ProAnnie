"use client";
/** Inspector: mã OpenUI Lang đang stream, kế hoạch JSON, số đo, và 6 phép kiểm chứng khả thi của lượt hỏi đang chọn. */
import { useMemo, useState } from "react";
import { KIND_TO_COMPONENT, edukitJSONSchema } from "@proannie/edukit";
import { CodeView } from "./CodeView";
import { SIcon } from "./StudioIcons";
import { buildProof, componentUsage, mainComponent, type ParseSummary, type ProofStatus } from "./analyze";
import type { Turn } from "./useStudio";

type Tab = "code" | "plan" | "metrics";

const TABS: { id: Tab; label: string }[] = [
  { id: "code", label: "OpenUI Lang" },
  { id: "plan", label: "Kế hoạch" },
  { id: "metrics", label: "Số đo" },
];

const KNOWN_COMPONENTS: ReadonlySet<string> = new Set(
  Object.keys((edukitJSONSchema() as { $defs?: Record<string, unknown> }).$defs ?? {}),
);

const STATUS_ICON: Record<ProofStatus, "check" | "x" | "clock"> = { pass: "check", fail: "x", pending: "clock" };
const STATUS_WORD: Record<ProofStatus, string> = { pass: "Đạt", fail: "Chưa đạt", pending: "Đang chờ" };

const ms = (n: number | undefined) => (n === undefined ? "–" : n >= 1000 ? `${(n / 1000).toFixed(2)} s` : `${n} ms`);

export interface InspectorProps {
  turn: Turn | null;
  parse: ParseSummary | null;
  open: boolean;
  onClose: () => void;
}

export function Inspector({ turn, parse, open, onClose }: InspectorProps) {
  const [tab, setTab] = useState<Tab>("code");
  const [copied, setCopied] = useState(false);
  const usage = useMemo(() => componentUsage(turn?.program ?? ""), [turn?.program]);
  const proof = useMemo(() => (turn ? buildProof(turn, parse, KNOWN_COMPONENTS) : []), [turn, parse]);
  const passed = proof.filter((p) => p.status === "pass").length;
  const drawing = turn?.stage === "drawing";

  const copy = async () => {
    if (!turn?.program) return;
    try {
      await navigator.clipboard.writeText(turn.program);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard bị chặn → bỏ qua */
    }
  };

  const planJSON = turn?.plan ? JSON.stringify(turn.plan, null, 2) : "";
  const lines = turn?.program ? turn.program.split("\n").length : 0;

  return (
    <aside className="st-inspector" data-open={open || undefined} aria-label="Inspector OpenUI">
      <header className="st-insp-head">
        <div>
          <p className="st-eyebrow">Inspector</p>
          <h2>Bên trong một câu trả lời</h2>
        </div>
        <button type="button" className="st-icon-btn st-insp-close" onClick={onClose} aria-label="Đóng inspector">
          <SIcon name="x" />
        </button>
      </header>

      {!turn ? (
        <div className="st-insp-empty">
          <SIcon name="code" size={34} />
          <p>Hỏi Annie một câu. Mã OpenUI Lang sẽ chạy ở đây từng dòng, còn bên trái là hình được vẽ từ chính mã đó.</p>
        </div>
      ) : (
        <>
          <div className="st-tabs" role="tablist" aria-label="Chế độ xem">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" id={`st-tab-${t.id}`} aria-selected={tab === t.id} aria-controls="st-tabpanel" className="st-tab" onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>

          <div className="st-tabpanel" role="tabpanel" id="st-tabpanel" aria-labelledby={`st-tab-${tab}`}>
            {tab === "code" ? (
              <>
                <div className="st-code-bar">
                  <span>
                    {turn.program ? `${lines} dòng · ${turn.program.length} ký tự` : turn.plan === null ? "Không có hình cho câu này" : "Chưa có mã"}
                  </span>
                  <button type="button" className="st-chip-btn" onClick={copy} disabled={!turn.program}>
                    <SIcon name={copied ? "check" : "copy"} size={16} />
                    {copied ? "Đã chép" : "Chép mã"}
                  </button>
                </div>
                <CodeView text={turn.program} streaming={drawing} label="Mã OpenUI Lang" />
              </>
            ) : null}

            {tab === "plan" ? (
              <>
                <div className="st-code-bar">
                  <span>{turn.plan ? `kind = ${turn.plan.kind} → ${mainComponent(turn.program) ?? KIND_TO_COMPONENT[turn.plan.kind]}` : turn.plan === null ? "plan = null" : "Đang chờ kế hoạch…"}</span>
                </div>
                <CodeView text={planJSON} label="Kế hoạch hình dạng JSON" />
              </>
            ) : null}

            {tab === "metrics" ? (
              <div className="st-metrics">
                <dl className="st-stat-grid">
                  <Stat label="Chữ đầu tiên" value={ms(turn.t.textAt)} />
                  <Stat label="Có kế hoạch hình" value={ms(turn.t.planAt)} />
                  <Stat label="Nét vẽ đầu tiên" value={ms(turn.t.uiAt)} />
                  <Stat label="Hoàn tất" value={turn.stage === "done" ? ms(turn.t.doneAt) : "–"} />
                </dl>
                <h3>Thành phần đã dùng</h3>
                {usage.length ? (
                  <ul className="st-usage">
                    {usage.map((u) => (
                      <li key={u.name} data-known={KNOWN_COMPONENTS.has(u.name) || undefined}>
                        <code>{u.name}</code>
                        <span>×{u.count}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="st-muted">Chưa có thành phần nào.</p>
                )}
                <h3>Nguồn</h3>
                <p className="st-muted">
                  {turn.source === "gemini" ? `Gemini · ${turn.model}` : turn.source === "mock" ? "Kịch bản mẫu (không gọi model)" : "Đang kết nối…"}
                  {turn.fallback ? " · Gemini lỗi nên dùng kịch bản mẫu" : ""}
                </p>
              </div>
            ) : null}
          </div>

          <section className="st-proof" aria-label="Kiểm chứng khả thi">
            <header>
              <h3>Kiểm chứng khả thi</h3>
              <span className="st-score" data-full={passed === proof.length || undefined}>
                {passed}/{proof.length}
              </span>
            </header>
            <ul>
              {proof.map((p) => (
                <li key={p.id} data-status={p.status}>
                  <span className="st-proof-ico">
                    <SIcon name={STATUS_ICON[p.status]} size={14} />
                    <span className="st-sr">{STATUS_WORD[p.status]}:</span>
                  </span>
                  <div>
                    <strong>{p.label}</strong>
                    <small>{p.detail}</small>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </aside>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="st-stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
