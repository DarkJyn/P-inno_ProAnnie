"use client";
/** Màn hình đồng ý của phụ huynh: một tờ giấy đặt trên bàn, Annie đứng bên cạnh. Đã đồng ý trước đó → sang /talk. */
import { useEffect, useState } from "react";
import { AnnieAvatar, EduThemeProvider } from "@proannie/edukit";
import { hasConsent, saveConsent } from "@/session/consent";
import { AnnieDesk } from "@/world/AnnieDesk";
import type { DeskShot } from "@/world/desk/types";

const ASIDE: DeskShot = { type: "aside" };

const POINTS = [
  "Giọng bé được gửi tới Google (Gemini) để Annie trả lời ngay. Âm thanh do Google xử lý.",
  "ProAnnie KHÔNG lưu ghi âm và không lưu lời nói của bé.",
  "Dành cho bé 5–8 tuổi. Nên có người lớn ở gần khi bé dùng.",
  "Bé có thể dừng Annie bất cứ lúc nào bằng cách chạm vào Annie hoặc chiếc cốc.",
];

export function ConsentScreen() {
  const [checked, setChecked] = useState(false);
  const [show, setShow] = useState(false);
  const [world, setWorld] = useState<boolean | null>(null);

  useEffect(() => {
    if (hasConsent()) window.location.replace("/talk");
    else setShow(true);
  }, []);

  const go = (typing: boolean) => {
    if (!checked) return;
    // Không lưu được (chặn localStorage) → vẫn vào được trong tab này qua query.
    const q = new URLSearchParams();
    if (typing) q.set("typing", "1");
    if (!saveConsent()) q.set("consent", "1");
    const qs = q.toString();
    window.location.assign(qs ? `/talk?${qs}` : "/talk");
  };

  return (
    <EduThemeProvider>
      <main className="dk dk-aside" aria-busy={!show} data-world={world === true ? "on" : "off"}>
        {show ? (
          <>
            <AnnieDesk shot={ASIDE} annie="idle" onReady={setWorld} />
            <section className="dk-paper dk-sheet" aria-labelledby="dk-consent-title">
              {world === false ? <AnnieAvatar state="idle" size={96} /> : null}
              <h1 id="dk-consent-title">Ba mẹ đọc giúp nhé</h1>
              {POINTS.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p className="dk-legal">Theo Luật Bảo vệ dữ liệu cá nhân 91/2025 và Nghị định 356/2025. Bản v1, sẽ được luật sư rà soát.</p>
              <label className="dk-check">
                <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                Tôi là cha/mẹ/người giám hộ và đồng ý
              </label>
              <button type="button" className="dk-btn dk-btn--main" disabled={!checked} onClick={() => go(false)}>
                Đồng ý và bắt đầu
              </button>
              <button type="button" className="dk-link" disabled={!checked} onClick={() => go(true)}>
                Không dùng mic (bé chạm món đồ trên bàn)
              </button>
            </section>
          </>
        ) : null}
      </main>
    </EduThemeProvider>
  );
}
