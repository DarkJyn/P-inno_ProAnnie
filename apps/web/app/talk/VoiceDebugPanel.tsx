"use client";
/** [DEMO rảnh tay] Bảng chẩn đoán (`/talk?debug=1`): chữ wakeword nghe được, trạng thái, mức âm vs ngưỡng. */
import { useEffect, useState } from "react";
import { VOICE_MODE } from "@/voice/config";
import { wakewordSupported } from "@/voice/wakeword";
import { onVoiceDebug, voiceDebugEnabled, type VoiceDebugEvent } from "@/voice/debug";

interface Line {
  t: string;
  text: string;
  tone?: "ok" | "warn";
}

export function VoiceDebugPanel() {
  const [on, setOn] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [level, setLevel] = useState<{ rms: number; threshold: number } | null>(null);

  useEffect(() => {
    if (!voiceDebugEnabled()) return;
    setOn(true);
    return onVoiceDebug((e: VoiceDebugEvent) => {
      if (e.kind === "level") return setLevel({ rms: e.rms, threshold: e.threshold });
      const t = new Date().toLocaleTimeString("vi-VN");
      const line: Line =
        e.kind === "wake-heard"
          ? { t, text: `nghe: "${e.text}"${e.final ? " (chốt)" : ""}${e.matched ? "  ✔ KHỚP" : ""}`, tone: e.matched ? "ok" : undefined }
          : e.kind === "wake-status"
            ? { t, text: e.status, tone: e.status.startsWith("error") ? "warn" : undefined }
            : { t, text: `lượt: ${e.status}` };
      // interim lặp lại nhiều: chỉ giữ dòng mới nhất nếu cùng loại "nghe" chưa chốt
      setLines((ls) => {
        const prev = ls[0];
        const replace = e.kind === "wake-heard" && prev?.text.startsWith("nghe:") && !prev.text.includes("(chốt)");
        return [line, ...(replace ? ls.slice(1) : ls)].slice(0, 40);
      });
    });
  }, []);

  if (!on) return null;
  const pct = level ? Math.min(100, (level.rms / Math.max(1, level.threshold * 2)) * 100) : 0;
  return (
    <div
      style={{
        position: "fixed", right: 8, bottom: 8, width: 360, maxHeight: "45vh", overflow: "auto", zIndex: 1000,
        background: "rgba(20,20,30,.88)", color: "#eee", font: "12px/1.4 ui-monospace,monospace", padding: 8, borderRadius: 8,
      }}
    >
      <div style={{ marginBottom: 6 }}>
        VOICE_MODE={VOICE_MODE} · SpeechRecognition={wakewordSupported() ? "có" : "KHÔNG"}
      </div>
      <div style={{ marginBottom: 6 }}>
        Mức mic: {level ? `${level.rms} / ngưỡng ${level.threshold}` : "— (chỉ có khi Annie thức)"}
        <div style={{ height: 6, background: "#444", marginTop: 3, position: "relative" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: level && level.rms >= level.threshold ? "#4c4" : "#888" }} />
          <div style={{ position: "absolute", left: "50%", top: -2, bottom: -2, width: 2, background: "#fc4" }} />
        </div>
      </div>
      {lines.map((l, i) => (
        <div key={i} style={{ color: l.tone === "ok" ? "#7f7" : l.tone === "warn" ? "#f97" : undefined }}>
          {l.t} {l.text}
        </div>
      ))}
    </div>
  );
}
