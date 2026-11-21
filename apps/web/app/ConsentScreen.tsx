"use client";
/** Màn hình đồng ý của phụ huynh (design-system §7.4, §8.1). Đã đồng ý trước đó → sang /talk. */
import { useEffect, useState } from "react";
import { AnnieAvatar, EduThemeProvider } from "@proannie/edukit";
import { hasConsent, saveConsent } from "@/session/consent";
import { Icon, type IconName } from "@/stage/icons";

const POINTS: { icon: IconName; no?: boolean; text: string }[] = [
  { icon: "mic", text: "Giọng bé được gửi tới Google (Gemini) để Annie trả lời ngay. Âm thanh do Google xử lý." },
  { icon: "close", no: true, text: "ProAnnie KHÔNG lưu ghi âm và không lưu lời nói của bé." },
  { icon: "info", text: "Dành cho bé 5–8 tuổi. Nên có người lớn ở gần khi bé dùng." },
  { icon: "hand", text: "Bé có thể dừng Annie bất cứ lúc nào bằng cách chạm vào Annie hoặc nút tay." },
];

export function ConsentScreen() {
  const [checked, setChecked] = useState(false);
  const [show, setShow] = useState(false);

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
      <main className="pa-consent" aria-busy={!show}>
        {show ? (
          <>
            <AnnieAvatar state="idle" size={112} />
            <h1 className="pa-consent-hello">Chào ba mẹ! Mình là Annie</h1>
            <section className="pa-card" aria-labelledby="pa-consent-lead">
              <p id="pa-consent-lead">Trước khi bé trò chuyện, ba mẹ đọc giúp nhé:</p>
              <ul className="pa-points">
                {POINTS.map((p) => (
                  <li key={p.text}>
                    <span className={`pa-point-icon${p.no ? " pa-point-icon--no" : ""}`} aria-hidden="true">
                      <Icon name={p.icon} size={24} />
                    </span>
                    <span>{p.text}</span>
                  </li>
                ))}
              </ul>
              <p className="pa-legal">
                Theo Luật Bảo vệ dữ liệu cá nhân 91/2025 và Nghị định 356/2025. Bản v1, sẽ được luật sư rà soát.
              </p>
              <label className="pa-check">
                <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                Tôi là cha/mẹ/người giám hộ và đồng ý
              </label>
              <div className="pa-consent-actions">
                <button type="button" className="pa-btn pa-btn--primary" disabled={!checked} onClick={() => go(false)}>
                  <Icon name="check" size={26} />
                  Đồng ý và bắt đầu
                </button>
                <button type="button" className="pa-btn pa-btn--ghost" disabled={!checked} onClick={() => go(true)}>
                  <Icon name="keyboard" size={24} />
                  Dùng chế độ gõ chữ (không mic)
                </button>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </EduThemeProvider>
  );
}
