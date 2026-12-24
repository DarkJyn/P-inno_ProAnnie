"use client";
/**
 * Góc ba mẹ: một tờ giấy, chỉ chữ. Nơi duy nhất dẫn tới các trang cho người lớn (Làm theo Annie, Studio, Thư viện hình,
 * Phòng thí nghiệm). Màn của bé vào đây bằng chìa khóa (giữ một giây) → "Vào góc ba mẹ".
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { EduThemeProvider } from "@proannie/edukit";
import { GOOGLE_TERMS, TRIAL_NOTICE, clearConsent, micAllowed, setMicAllowed } from "@/session/consent";

const CAPTIONS_KEY = "proannie.captions";

const CONTROLS: [name: string, use: string][] = [
  ["Cốc giấy", "nói chuyện với Annie; trong bài làm là xin giúp"],
  ["Chuông đồng", "báo đã làm xong"],
  ["Nhà nhỏ", "về bàn học; trong bài làm là dừng bài"],
  ["Chìa khóa", "giữ một giây để mở thông tin cho ba mẹ"],
  ["Annie", "chạm khi Annie đang nói để ngắt lời"],
];

const PAGES: { href: string; title: string; text: string }[] = [
  { href: "/howto", title: "Làm theo Annie", text: "Hướng dẫn từng bước có hình động, ba mẹ làm cùng bé (đang thử nghiệm)." },
  { href: "/studio", title: "Annie Studio", text: "Hỏi bằng chữ, xem Annie viết lời giải và vẽ hình từng bước." },
  { href: "/gallery", title: "Thư viện hình", text: "Các dạng hình và bộ tranh Annie dùng để giảng bài." },
  { href: "/lab/pipeline", title: "Phòng thí nghiệm", text: "Từng chặng xử lý của một câu hỏi, dành cho người làm sản phẩm." },
];

export function ParentsScreen() {
  const [captions, setCaptions] = useState(true);
  const [mic, setMic] = useState(true);
  useEffect(() => {
    setMic(micAllowed());
    try {
      setCaptions(window.localStorage.getItem(CAPTIONS_KEY) !== "off");
    } catch {
      /* ignore */
    }
  }, []);
  const toggleCaptions = () => {
    setCaptions((c) => {
      try {
        window.localStorage.setItem(CAPTIONS_KEY, c ? "off" : "on");
      } catch {
        /* ignore */
      }
      return !c;
    });
  };

  return (
    <EduThemeProvider>
      <main className="dk dk-page">
        <article className="dk-paper dk-column">
          <header className="dk-page-head">
            <h1>Góc ba mẹ</h1>
            <Link href="/talk" className="dk-btn">
              Về bàn học
            </Link>
          </header>

          <section aria-labelledby="pa-use">
            <h2 id="pa-use">Cách dùng</h2>
            <p>Đồ vật trên bàn là nút bấm, không cần biết đọc.</p>
            <dl className="dk-terms">
              {CONTROLS.map(([name, use]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{use}</dd>
                </div>
              ))}
            </dl>
            <label className="dk-check">
              <input type="checkbox" checked={captions} onChange={toggleCaptions} />
              Hiện phụ đề lời Annie
            </label>
            <label className="dk-check">
              <input
                type="checkbox"
                checked={mic}
                onChange={() => {
                  setMicAllowed(!mic);
                  setMic(!mic);
                }}
              />
              Dùng mic để người dùng thử nói với Annie
            </label>
          </section>

          <section aria-labelledby="pa-privacy">
            <h2 id="pa-privacy">Quyền riêng tư</h2>
            <p>
              <strong>{TRIAL_NOTICE}.</strong>
            </p>
            <p>Giọng nói được gửi tới Google (Gemini) để Annie trả lời ngay. Âm thanh do Google xử lý.</p>
            <p>ProAnnie không lưu ghi âm và không lưu lời nói.</p>
            <p>
              Google xử lý dữ liệu theo <a href={GOOGLE_TERMS} target="_blank" rel="noreferrer">điều khoản riêng của Google</a>. Không dùng mic thì chỉ chữ của câu hỏi được gửi đi.
            </p>
            <p className="dk-legal">Theo Luật Bảo vệ dữ liệu cá nhân 91/2025 và Nghị định 356/2025.</p>
            <button
              type="button"
              className="dk-btn"
              onClick={() => {
                clearConsent();
                window.location.assign("/");
              }}
            >
              Rút đồng ý, xem lại màn hình đồng ý
            </button>
          </section>

          <nav aria-labelledby="pa-pages">
            <h2 id="pa-pages">Trang cho người lớn</h2>
            <ul className="dk-rows">
              {PAGES.map((p) => (
                <li key={p.href}>
                  <Link href={p.href}>
                    <strong>{p.title}</strong>
                    <span>{p.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </article>
      </main>
    </EduThemeProvider>
  );
}
