/**
 * EduKit v3 "sách tranh đậm màu" (2026-11-29).
 *
 * Mọi khung, thẻ, nút dùng chung "ngôn ngữ nét" với bộ tranh SVG: viền mực navy 3px + bóng cứng lệch xuống
 * (giống sticker / đồ chơi), khối màu đặc thay vì tô nhạt 13%. Mục tiêu: nội dung nổi hẳn lên khỏi nền,
 * hết cảm giác "thẻ trắng mờ trên nền kem" chung chung.
 *
 * Tiêm sau EDUKIT_CSS + EDUKIT_V2_CSS nên chỉ cần ghi đè. Chữ luôn là ink trên nền sáng (≥ 4.5:1):
 * nền thẻ bước = màu cat-n pha 38% với trắng (luôn đủ sáng cho chữ ink).
 */
import { C, cat } from "./shared";

const S = C.surface;
const INK = C.ink;
/** Viền + bóng cứng (token có fallback). */
const LINE = `var(--ek-line-width,3px) solid ${INK}`;
const HARD = (y: number) => `0 ${y}px 0 ${INK}`;

export const EDUKIT_V3_CSS = `
.ek-scene{gap:var(--ek-space-5,24px);border:${LINE};box-shadow:${HARD(6)}}
.ek-scene-head{gap:14px;align-self:flex-start;max-width:100%}
.ek-scene-icon{width:72px;height:72px;background:${C.secondary};border:${LINE};box-shadow:${HARD(4)};transform:rotate(-6deg)}
.ek-scene-title{background:${S};border:${LINE};border-radius:20px;padding:6px 20px 8px;box-shadow:${HARD(4)};
  font-size:clamp(26px,3.2vw,var(--ek-font-size-2xl,44px));letter-spacing:-.01em}

/* trang giấy: trắng, viền mực, bóng cứng */
.ek-panel{border:${LINE};box-shadow:${HARD(6)};border-radius:28px}

/* thẻ & nút chung */
.ek-card{border:${LINE};box-shadow:${HARD(4)}}
.ek-tap{border:${LINE};box-shadow:${HARD(4)};transition:transform var(--ek-motion-fast,150ms) var(--ek-motion-ease-out,ease-out),box-shadow var(--ek-motion-fast,150ms),background-color var(--ek-motion-fast,150ms)}
.ek-tap:not([disabled]):hover{transform:translateY(-2px);box-shadow:${HARD(6)}}
.ek-tap:active{transform:translateY(4px);box-shadow:${HARD(0)}}
.ek-tap[aria-pressed="true"]{background:color-mix(in srgb,${C.secondary} 55%,${S});border-color:${INK}}

/* thẻ bước: khối màu đặc của bước, hình trên đĩa trắng viền mực */
.ek-tile{--ek-tile:${cat(6)};background:color-mix(in srgb,var(--ek-tile) 38%,${S});border:${LINE};box-shadow:${HARD(5)};
  border-radius:24px;padding:18px 10px 12px}
.ek-tile-pic{background:${S};border:2.5px solid ${INK};box-shadow:none;padding:6px}
.ek-tile .ek-label,.ek-tile[data-state] .ek-label{color:${INK}}
.ek-tile-num{top:-16px;left:-12px;min-width:38px;height:38px;background:${INK};color:${S};border:3px solid ${S};box-shadow:none;font-size:20px}
.ek-tile[data-state="active"]{background:color-mix(in srgb,var(--ek-tile) 62%,${S});border-color:${INK};
  box-shadow:0 0 0 5px ${C.secondary},0 0 0 8px ${INK},0 12px 0 ${INK}}
.ek-tile[data-state="active"] .ek-tile-num{background:${C.secondary};color:${INK};border-color:${INK}}
.ek-tile[data-state="active"]::after{inset:-16px;border-radius:34px;border:4px solid ${C.secondary}}
.ek-tile[data-state="dim"]{background:color-mix(in srgb,var(--ek-tile) 16%,${S});border-color:${INK};box-shadow:${HARD(3)}}
.ek-tile[data-state="dim"] .ek-tile-pic{filter:saturate(.75);opacity:.9}
.ek-tile[data-state="dim"] .ek-tile-num{background:${C.inkSoft};border-color:${S};color:${S}}

/* toán */
.ek-tray{background:color-mix(in srgb,${C.secondary} 30%,${S});border:${LINE};box-shadow:${HARD(5)}}
.ek-group{border:3px dashed ${INK}}
.ek-eq-chip{border:${LINE};box-shadow:${HARD(5)};border-radius:18px}
.ek-eq-chip[data-unknown="true"]{background:color-mix(in srgb,${C.accent} 45%,${S});border-style:dashed;border-color:${INK}}
.ek-eq-op{color:${INK}}
.ek-op{color:${INK}}
.ek-plate{box-shadow:inset 0 0 0 7px color-mix(in srgb,var(--ek-tile) 55%,${S}),inset 0 0 0 10px ${S},0 0 0 3px ${INK},0 6px 0 ${INK}}
.ek-count-badge,.ek-badge{border:3px solid ${INK};color:${INK}}

/* quiz "Đố bé": bé chưa biết đọc → nút là THẺ HÌNH vuông to (tranh / số + chấm), chữ chỉ là dòng nhỏ cho ba mẹ */
.ek-quiz{background:color-mix(in srgb,${C.secondary} 30%,${S});overflow:visible;gap:14px}
.ek-quiz-head{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;max-width:720px}
.ek-quiz-say{width:64px;height:64px;flex:none;border-radius:50%;padding:0;background:${C.secondary}}
.ek-quiz[data-state="ask"] .ek-quiz-say{animation:ek-say 2.4s ease-in-out 2}
@keyframes ek-say{0%,70%,100%{transform:scale(1)}80%{transform:scale(1.12)}90%{transform:scale(.97)}}
.ek-quiz-pic{width:64px;height:64px;flex:none;border-radius:50%;background:${S};border:${LINE};display:grid;place-items:center}
.ek-quiz-q{margin:0;font-weight:800;font-size:var(--ek-font-size-lg,22px);line-height:1.2;color:${INK};text-align:left;overflow-wrap:anywhere;min-width:0}
.ek-quiz-choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr));gap:14px;width:100%;max-width:720px}
.ek-quiz-choices[data-n="4"]{grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr))}
.ek-choice{--ek-tile:${cat(6)};flex-direction:column;gap:6px;min-height:128px;padding:12px 8px 10px;border-radius:24px;
  background:color-mix(in srgb,var(--ek-tile) 26%,${S});color:${INK};font-size:var(--ek-font-size-xl,26px);font-weight:800}
.ek-choice .ek-choice-pic{display:grid;place-items:center;width:92px;height:92px;border-radius:50%;padding:0;background:${S};border:2.5px solid ${INK}}
.ek-choice-num{display:flex;flex-direction:column;align-items:center;gap:6px}
.ek-choice-digit{font-family:var(--ek-font-display,inherit);font-size:56px;line-height:1;font-weight:800}
.ek-choice-dots{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;max-width:120px}
.ek-choice-dots i{width:16px;height:16px;border-radius:50%;border:2px solid ${INK}}
.ek-choice-word{font-family:var(--ek-font-display,inherit);font-size:44px;line-height:1.05;padding:8px 4px;overflow-wrap:anywhere}
.ek-choice-cap{font-size:15px;font-weight:700;line-height:1.15;color:${C.inkSoft};overflow-wrap:anywhere}
.ek-choice[data-result="correct"]{background:color-mix(in srgb,var(--ek-color-cat-4,#69DB7C) 60%,${S});border-color:${INK};
  box-shadow:0 0 0 6px ${C.success},0 0 0 9px ${INK},${HARD(6)};z-index:3}
.ek-choice[data-result="wrong"]{background:color-mix(in srgb,${INK} 8%,${S});border-color:${INK};border-style:dashed;box-shadow:none;filter:grayscale(.85)}
.ek-choice[data-result="wrong"] .ek-choice-pic{filter:none}
.ek-choice[data-result="picked"]{background:color-mix(in srgb,${C.primary} 22%,${S});border-color:${INK}}
.ek-choice[data-hint]{box-shadow:0 0 0 5px ${C.secondary},0 0 0 8px ${INK},${HARD(4)}}
.ek-choice[disabled]:not([data-result]){filter:saturate(.6)}
.ek-result-icon{position:absolute;top:-16px;right:-16px;width:44px;height:44px;z-index:4}
.ek-choice[data-result="wrong"] .ek-result-icon{top:50%;left:50%;right:auto;margin:-22px 0 0 -22px;transform-origin:center}
.ek-quiz-again,.ek-quiz-yay-badge{display:inline-flex;align-items:center;gap:8px;padding:6px 18px;border-radius:999px;border:${LINE};
  box-shadow:${HARD(4)};font-weight:800;font-size:var(--ek-font-size-lg,22px);color:${INK}}
.ek-quiz-again{background:${S}}
.ek-quiz-slot{position:relative;flex:1 1 auto;min-width:0;min-height:56px;display:flex;align-items:center}
.ek-quiz-yay{position:relative;display:flex;justify-content:flex-start}
.ek-quiz-yay-badge{background:${C.secondary};font-family:var(--ek-font-display,inherit);font-size:clamp(22px,2.6vw,28px);position:relative;z-index:2;white-space:nowrap}
.ek-quiz-again{white-space:nowrap}
.ek-quiz[data-state="retry"] .ek-quiz-pic,.ek-quiz[data-state="solved"] .ek-quiz-pic{display:none}
.ek-quiz-again .ek-glyph,.ek-quiz-yay-badge .ek-glyph{width:30px!important;height:30px!important;flex:none}
.ek-quiz-yay-burst{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:6}
.ek-quiz[data-state="solved"]{background:color-mix(in srgb,var(--ek-color-cat-4,#69DB7C) 28%,${S})}
@media (max-width:420px){.ek-choice{min-height:112px}.ek-choice .ek-choice-pic{width:72px;height:72px}.ek-choice .ek-choice-pic .ek-glyph{width:60px!important;height:60px!important}
  .ek-choice-digit{font-size:46px}.ek-quiz-say,.ek-quiz-pic{width:56px;height:56px}}

/* nhãn bộ phận */
.ek-tagdot{border-color:${INK}}

/* ---------- 5 dạng hình v3: trạng thái bước dùng chung ---------- */
.ek-syl-card[data-state="active"],.ek-syl-word[data-state="active"],.ek-sort-bin[data-state="active"],
.ek-measure-row[data-state="active"] .ek-measure-bar,.ek-graph-col[data-state="active"] .ek-graph-stack{
  box-shadow:0 0 0 5px ${C.secondary},0 0 0 8px ${INK},0 10px 0 ${INK};transform:translateY(-4px);z-index:2}
.ek-syl-card,.ek-syl-word,.ek-sort-bin,.ek-measure-bar,.ek-graph-stack{position:relative;
  transition:transform var(--ek-motion-base,260ms) var(--ek-motion-ease-bounce,ease-out),box-shadow var(--ek-motion-base,260ms),background-color var(--ek-motion-base,260ms)}

/* ghép vần */
.ek-syl{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px 14px}
.ek-syl-card{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;min-width:88px;height:108px;padding:0 20px;
  border-radius:24px;background:color-mix(in srgb,var(--ek-tile,${cat(6)}) 45%,${S});border:${LINE};box-shadow:${HARD(5)};
  font-family:var(--ek-font-display,inherit);font-weight:800;font-size:68px;line-height:1;color:${INK}}
.ek-syl-card[data-state="dim"]{background:color-mix(in srgb,var(--ek-tile,${cat(6)}) 14%,${S});box-shadow:${HARD(3)}}
.ek-syl-tone{background:color-mix(in srgb,${C.accent} 45%,${S});min-width:104px;gap:2px}
.ek-syl-mark{font-size:64px;line-height:.9}
.ek-syl-tone-name{font-family:var(--ek-font-body,inherit);font-size:16px;font-weight:800}
.ek-syl-word{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 26px 12px;border-radius:28px;background:${S};
  border:4px solid ${INK};box-shadow:${HARD(6)}}
.ek-syl-word-text{font-family:var(--ek-font-display,inherit);font-weight:800;font-size:76px;line-height:1}
.ek-syl-word[data-hidden]{background:color-mix(in srgb,${C.accent} 30%,${S});border-style:dashed;min-width:120px}

/* phân loại */
.ek-sort{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:20px;width:100%}
.ek-sort-bin{background:${S};border:${LINE};border-radius:26px;box-shadow:${HARD(5)};overflow:hidden;display:flex;flex-direction:column}
.ek-sort-head{display:flex;align-items:center;gap:10px;padding:10px 14px;background:color-mix(in srgb,var(--ek-tile) 55%,${S});border-bottom:${LINE}}
.ek-sort-head .ek-label{text-align:left;color:${INK}}
.ek-sort-sign{width:54px;height:54px;flex:none;border-radius:50%;background:${S};border:2.5px solid ${INK};display:grid;place-items:center}
.ek-sort-items{list-style:none;margin:0;padding:14px;flex:1;min-height:128px;display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-content:flex-start;
  background:repeating-linear-gradient(45deg,color-mix(in srgb,var(--ek-tile) 14%,${S}) 0 10px,${S} 10px 20px)}
.ek-sort-items li{width:74px;height:74px;border-radius:50%;background:${S};border:2.5px solid ${INK};display:grid;place-items:center;box-shadow:${HARD(3)}}
.ek-sort-bin[data-state="dim"] .ek-sort-head{background:color-mix(in srgb,var(--ek-tile) 20%,${S})}

/* đo dài – cao */
.ek-measure-wrap{width:100%;container-type:inline-size}
.ek-measure{--ek-unit:min(48px,calc((100cqw - 132px) / var(--ek-units,10)));display:flex;flex-direction:column;gap:16px;width:100%}
.ek-measure-row{display:flex;align-items:center;gap:12px}
.ek-measure-row .ek-label{text-align:left;color:${INK};margin-left:10px}
.ek-measure-pic{width:92px;flex:none;display:flex;flex-direction:column;align-items:center;gap:2px}
.ek-measure-name{font-weight:800;font-size:16px;line-height:1.15;text-align:center;color:${INK};overflow-wrap:anywhere}
.ek-measure-bar{display:flex;flex:none;height:46px;width:calc(var(--ek-len) * var(--ek-unit));border-radius:12px}
.ek-measure-bar i{flex:1;background:color-mix(in srgb,var(--ek-tile) 62%,${S});border:2.5px solid ${INK};margin-left:-2.5px;
  box-shadow:inset 0 -5px 0 color-mix(in srgb,var(--ek-tile) 85%,${INK} 15%)}
.ek-measure-bar i:first-child{margin-left:0;border-radius:12px 0 0 12px}
.ek-measure-bar i:last-of-type{border-radius:0 12px 12px 0}
.ek-measure-bar i:only-of-type{border-radius:12px}
.ek-measure-num{position:absolute;top:-16px;right:-14px;min-width:36px;height:36px;padding:0 6px;border-radius:999px;background:${INK};color:${S};
  border:3px solid ${S};display:grid;place-items:center;font-family:var(--ek-font-display,inherit);font-weight:800;font-size:20px;line-height:1}
.ek-measure-row[data-state="dim"] .ek-measure-bar i{background:color-mix(in srgb,var(--ek-tile) 22%,${S});box-shadow:none}
.ek-ruler{display:flex;align-items:flex-start;gap:12px;margin-top:2px}
.ek-ruler-scale{position:relative;flex:none;height:42px;width:calc(var(--ek-len) * var(--ek-unit));background:var(--ek-ill-sun,#FFD43B);
  border:${LINE};border-radius:8px;box-shadow:${HARD(4)}}
.ek-ruler-tick{position:absolute;top:0;transform:translateX(-50%);padding-top:12px;font-weight:800;font-size:14px;line-height:1;color:${INK}}
.ek-ruler-tick::before{content:"";position:absolute;top:0;left:50%;width:2.5px;height:9px;margin-left:-1.25px;background:${INK}}
.ek-ruler-tick:first-child,.ek-ruler-tick:last-child{color:transparent}
.ek-ruler-unit{font-weight:800;font-size:16px;align-self:center;margin-left:10px}
.ek-measure--h{--ek-unit:min(30px,calc((100cqw) / 22));flex-direction:row;align-items:flex-end;justify-content:center;gap:28px}
.ek-measure--h .ek-measure-row{flex-direction:column;justify-content:flex-end;gap:8px}
.ek-measure--h .ek-measure-row .ek-label{margin:0;text-align:center}
.ek-measure--h .ek-measure-bar{flex-direction:column-reverse;width:56px;height:calc(var(--ek-len) * var(--ek-unit) * 1.6)}
.ek-measure--h .ek-measure-bar i{margin:-2.5px 0 0}
.ek-measure--h .ek-measure-bar i:first-child{margin-top:0;border-radius:0 0 12px 12px}
.ek-measure--h .ek-measure-bar i:last-of-type{border-radius:12px 12px 0 0}
.ek-measure--h .ek-measure-bar i:only-of-type{border-radius:12px}

/* biểu đồ tranh */
.ek-graph{display:flex;justify-content:center;align-items:flex-end;gap:16px;width:100%;flex-wrap:wrap}
.ek-graph-col{display:flex;flex-direction:column;align-items:center;gap:10px;flex:0 1 128px;min-width:88px}
.ek-graph-stack{list-style:none;margin:0;padding:8px 6px;width:100%;display:flex;flex-direction:column-reverse;align-items:center;gap:4px;
  min-height:calc(var(--ek-rows,5) * 46px + 16px);background:color-mix(in srgb,var(--ek-tile) 22%,${S});
  border:${LINE};border-radius:20px 20px 10px 10px;box-shadow:${HARD(4)}}
.ek-graph-stack li{line-height:0}
.ek-graph-col[data-state="dim"] .ek-graph-stack{background:color-mix(in srgb,var(--ek-tile) 8%,${S})}
.ek-graph-num{min-width:48px;height:48px;padding:0 8px;border-radius:999px;background:${INK};color:${S};display:grid;place-items:center;
  font-family:var(--ek-font-display,inherit);font-weight:800;font-size:26px;line-height:1}
.ek-graph-num[data-hidden]{background:color-mix(in srgb,${C.accent} 45%,${S});color:${INK};border:3px dashed ${INK}}
.ek-graph-foot{display:flex;flex-direction:column;align-items:center;gap:2px}
.ek-graph-foot .ek-label{color:${INK}}

/* chuỗi thức ăn */
.ek-chain{list-style:none;margin:0;padding:16px 0 26px;width:100%;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;row-gap:26px;column-gap:4px;
  background:linear-gradient(to top,var(--ek-ill-leaf,#69DB7C) 0 14px,${INK} 14px 17px,transparent 17px)}
.ek-chain-node .ek-tile{width:clamp(110px,17vw,144px);border-radius:72px 72px 24px 24px;padding-top:20px}
.ek-chain-link{display:flex;flex-direction:column;align-items:center;gap:2px;max-width:78px;text-align:center;font-weight:800;font-size:13px;line-height:1.15;color:${INK}}

@media (max-width:560px){
  .ek-scene{box-shadow:${HARD(4)}}
  .ek-scene-icon{width:58px;height:58px}
  .ek-scene-title{padding:4px 14px 6px}
  .ek-syl-card{font-size:46px;height:80px;min-width:64px;padding:0 12px}
  .ek-syl-word-text{font-size:52px}
  .ek-measure-pic{width:76px}
}
@media (prefers-reduced-motion:reduce){
  .ek-syl-card,.ek-syl-word,.ek-sort-bin,.ek-measure-bar,.ek-graph-stack{transition:none}
}
`;

export function EdukitV3Styles() {
  return (
    <style href="proannie-edukit-v3" precedence="default">
      {EDUKIT_V3_CSS}
    </style>
  );
}
