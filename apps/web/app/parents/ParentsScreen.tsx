"use client";
/**
 * Góc ba mẹ (design-system §12.4): nơi duy nhất dẫn tới các công cụ cho người lớn (Studio, Thư viện hình, Phòng thí nghiệm)
 * và phần thông tin/quyền riêng tư. Màn của bé (/talk) chỉ có một nút "Ba mẹ" dẫn về đây.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { EduThemeProvider, PictureGlyph } from "@proannie/edukit";
import { clearConsent } from "@/session/consent";
import { Icon } from "@/stage/icons";

const CAPTIONS_KEY = "proannie.captions";

const DOORS: { href: string; pic: string; color: string; title: string; text: string }[] = [
  { href: "/studio", pic: "pencil", color: "var(--ek-color-cat-7)", title: "Annie Studio", text: "Hỏi bằng chữ, xem Annie viết lời giải và vẽ hình từng bước." },
  { href: "/gallery", pic: "crayon", color: "var(--ek-color-cat-3)", title: "Thư viện hình", text: "Các dạng hình và bộ tranh Annie dùng để giảng bài." },
  { href: "/howto", pic: "star", color: "var(--ek-color-cat-2)", title: "Làm theo Annie", text: "Hướng dẫn từng bước có hình động (đang thử nghiệm)." },
  { href: "/lab/pipeline", pic: "lightbulb", color: "var(--ek-color-cat-5)", title: "Phòng thí nghiệm", text: "Xem từng chặng xử lý của một câu hỏi, dành cho người làm sản phẩm." },
];

export function ParentsScreen() {
  const [captions, setCaptions] = useState(true);
  useEffect(() => {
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
      <main className="pa-parents-page">
        <header className="pa-parents-head">
          <Link href="/talk" className="pa-btn pa-btn--icon" aria-label="Về với Annie">
            <Icon name="back" />
          </Link>
          <h1>Góc ba mẹ</h1>
          <p>Phần này dành cho người lớn. Bé chỉ cần màn trò chuyện với Annie.</p>
        </header>

        <nav className="pa-doors" aria-label="Công cụ cho ba mẹ">
          {DOORS.map((d) => (
            <Link key={d.href} href={d.href} className="pa-door" style={{ ["--pa-dc" as string]: d.color }}>
              <span className="pa-door-pic" aria-hidden="true">
                <PictureGlyph name={d.pic} size={44} />
              </span>
              <h2>{d.title}</h2>
              <p>{d.text}</p>
            </Link>
          ))}
        </nav>

        <section className="pa-card" aria-labelledby="pa-privacy-title">
          <h2 id="pa-privacy-title">Quyền riêng tư</h2>
          <p>
            Giọng bé được gửi tới Google (Gemini) để Annie trả lời ngay. ProAnnie không lưu ghi âm hay lời nói của bé. Bé có thể chạm
            vào Annie hoặc nút tay để ngắt lời bất cứ lúc nào.
          </p>
          <p className="pa-legal">Luật BVDLCN 91/2025 · NĐ 356/2025. Bản v1 — cần luật sư rà soát.</p>
          <div className="pa-parents-row">
            <button type="button" className="pa-btn" aria-pressed={captions} onClick={toggleCaptions}>
              <Icon name="captions" size={24} />
              Phụ đề lời Annie: {captions ? "đang bật" : "đang tắt"}
            </button>
            <button
              type="button"
              className="pa-btn"
              onClick={() => {
                clearConsent();
                window.location.assign("/");
              }}
            >
              Xem lại màn hình đồng ý
            </button>
          </div>
        </section>
      </main>
    </EduThemeProvider>
  );
}
