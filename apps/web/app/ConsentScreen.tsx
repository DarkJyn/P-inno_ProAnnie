"use client";
/** Màn hình đồng ý của phụ huynh: một tờ giấy đặt trên bàn, Annie đứng bên cạnh. Đã đồng ý trước đó → sang /talk. */
import { useEffect, useState } from "react";
import { AnnieAvatar, EduThemeProvider } from "@proannie/edukit";
import { GOOGLE_TERMS, TRIAL_NOTICE, hasConsent, saveConsent } from "@/session/consent";
import { AnnieDesk } from "@/world/AnnieDesk";
import type { DeskShot } from "@/world/desk/types";

const ASIDE: DeskShot = { type: "aside" };

const POINTS = [
  "Giọng nói và chữ của câu hỏi được gửi tới Google (Gemini) để hiểu và soạn câu trả lời. Âm thanh do Google xử lý.",
  "ProAnnie KHÔNG lưu ghi âm và không lưu lời nói.",
  "Dừng Annie bất cứ lúc nào: chạm vào Annie hoặc chiếc cốc. Đang làm bài cùng Annie thì chạm ngôi nhà nhỏ.",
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
    if (!saveConsent(!typing)) q.set("consent", "1");
    const qs = q.toString();
    window.location.assign(qs ? `/talk?${qs}` : "/talk");
  };

  return (
    <EduThemeProvider>
      <main className="dk dk-aside" aria-busy={!show} data-world={world === true ? "on" : world === false ? "none" : "off"}>
        {show ? (
          <>
            <AnnieDesk shot={ASIDE} annie="idle" onReady={setWorld} />
            <section className="dk-paper dk-sheet" aria-labelledby="dk-consent-title">
              {world === false ? <AnnieAvatar state="idle" size={72} /> : null}
              <h1 id="dk-consent-title">Đọc trước khi dùng thử</h1>
              <p>
                <strong>{TRIAL_NOTICE}.</strong>
              </p>
              {POINTS.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p className="dk-legal">
                Theo Luật Bảo vệ dữ liệu cá nhân 91/2025 và Nghị định 356/2025. Google xử lý dữ liệu theo{" "}
                <a href={GOOGLE_TERMS} target="_blank" rel="noreferrer">
                  điều khoản riêng của Google
                </a>
                . Rút lại đồng ý: giữ chìa khóa một giây.
              </p>
              <label className="dk-check">
                <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                Tôi là người lớn dùng thử và đồng ý
              </label>
              <button type="button" className="dk-btn dk-btn--main" disabled={!checked} onClick={() => go(false)}>
                Đồng ý và bắt đầu
              </button>
              <button type="button" className="dk-link" disabled={!checked} onClick={() => go(true)}>
                Bắt đầu mà không dùng mic
              </button>
              <p className="dk-legal dk-center">Không mic: chỉ gửi chữ câu hỏi tới Google.</p>
            </section>
          </>
        ) : null}
      </main>
    </EduThemeProvider>
  );
}
