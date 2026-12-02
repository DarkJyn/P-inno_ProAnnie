/**
 * EduKit v4 "đất sét mềm" (2026-11-30).
 *
 * Thay công thức v3 (viền mực navy + bóng cứng kiểu sticker) bằng claymorphism mềm để khớp với Annie 3D và thế giới 3D:
 *   - KHÔNG viền navy quanh thẻ / khung / nút. Chỗ nào cần ranh giới thì dùng viền là màu đậm hơn của chính nền đó.
 *   - Chiều sâu = một chồng bóng: "cạnh dày" phía dưới (màu nền pha 30% mực; bề mặt trắng dùng --ek-clay-edge),
 *     bóng mềm lan toả, và vệt sáng trong ở mép trên. Bo góc lớn (24–32px).
 *   - Nét mảnh đúng nghĩa "nét vẽ" (vạch thước, trục tia số, nét trong tranh SVG) vẫn giữ màu mực.
 *
 * Tiêm SAU EDUKIT_CSS + V2 + V3 nên chỉ ghi đè (không đổi markup / props). Chữ luôn là ink hoặc ink-soft trên nền sáng (≥ 4.5:1).
 * Nhiều phần tử là motion.* (transform inline) nên nhấc / nhấn dùng thuộc tính `translate` độc lập, không dùng `transform`.
 */
import { C, cat } from "./shared";

const S = C.surface;
const INK = C.ink;
const HI = "var(--ek-clay-hi,inset 0 6px 10px rgb(255 255 255 / 0.85))";
const DROP = "var(--ek-clay-drop,0 18px 28px rgb(31 42 68 / 0.22))";
const DROP_SM = "var(--ek-clay-drop-sm,0 8px 14px rgb(31 42 68 / 0.16))";
const EDGE = "var(--ek-clay-edge,#c9d6ea)";
const EDGE_PAPER = "var(--ek-clay-edge-paper,#e2d2b0)";
/** Cạnh dày: màu nền pha 30% mực. */
const dark = (fill: string) => `color-mix(in srgb,${fill} 70%,${INK})`;
/** Màu nền pha trắng. */
const tint = (fill: string, pct: number) => `color-mix(in srgb,${fill} ${pct}%,${S})`;
const T = "var(--ek-tile)";
const TEDGE = dark(T);
/** Rãnh / đường chia trên nền trắng (≥ 3:1 với trắng, mềm hơn mực). */
const GROOVE = `color-mix(in srgb,${INK} 42%,${EDGE})`;
const SHADE = (a: number) => `rgb(31 42 68 / ${a})`;
/** Bóng của thứ bấm được: vòng (tuỳ chọn) + cạnh dày co giãn theo --ek-e + bóng mềm + vệt sáng. */
const TAP_SHADOW = `0 var(--ek-e) 0 var(--ek-ec),var(--ek-ring),${DROP_SM},${HI}`;
const NO_RING = "0 0 0 0 transparent";
const ring = (color: string) => `0 0 0 5px ${S},0 0 0 9px ${color}`;
const FAST = "var(--ek-motion-fast,150ms)";
const BASE = "var(--ek-motion-base,260ms)";
const LEAF = "var(--ek-color-cat-4,#69DB7C)";

export const EDUKIT_V4_CSS = `
/* ---------- khung cảnh: app lo "tấm bảng", Scene trong suốt ---------- */
.ek-scene{background:transparent;border:0;box-shadow:none;overflow:visible;border-radius:32px}
.ek-scene>.ek-backdrop{border-radius:32px}
.ek-scene-icon{width:68px;height:68px;border:0;
  background:radial-gradient(circle at 30% 22%,rgb(255 255 255 / .65) 0 9%,transparent 32%),${C.secondary};
  box-shadow:inset 0 -7px 9px ${SHADE(0.24)},0 5px 0 ${SHADE(0.14)},0 0 0 4px ${S};transform:rotate(-7deg)}
.ek-scene-title{background:none;border:0;border-radius:0;padding:0;box-shadow:none;
  font-size:clamp(28px,3.6vw,var(--ek-font-size-2xl,44px));line-height:1.08;letter-spacing:-.01em}

/* trang giấy đất sét trắng */
.ek-panel{border:0;border-radius:30px;box-shadow:0 8px 0 ${EDGE},${DROP},${HI}}

/* thẻ & nút chung */
.ek-card{border:0;border-radius:24px;box-shadow:0 6px 0 ${EDGE},${DROP_SM},${HI}}
.ek-card[data-state="active"]{box-shadow:0 8px 0 ${EDGE},${ring(C.primary)},${DROP},${HI}}
.ek-badge{border:0;color:${INK};box-shadow:0 0 0 3px ${S},0 4px 0 3px ${dark(C.secondary)}}
.ek-count-badge{border:0;color:${INK};box-shadow:0 0 0 3px ${S},0 4px 0 3px ${dark(C.accent)}}
.ek-tap{--ek-e:6px;--ek-ec:${EDGE};--ek-ring:${NO_RING};border:0;border-radius:22px;box-shadow:${TAP_SHADOW};
  transition:translate ${FAST} var(--ek-motion-ease-out,ease-out),box-shadow ${FAST},background-color ${FAST}}
.ek-tap:not([disabled]):hover{--ek-e:9px;transform:none;translate:0 -3px;box-shadow:${TAP_SHADOW}}
.ek-tap:not([disabled]):active,.ek-tap:active{--ek-e:0px;transform:none;translate:0 6px;box-shadow:${TAP_SHADOW}}
.ek-tray .ek-tap{--ek-ec:${EDGE_PAPER}}
.ek-tap[aria-pressed="true"]{--ek-ec:${dark(C.secondary)};background:${tint(C.secondary, 55)}}
.ek-tap[data-ek-tag]{border:3px solid ${EDGE}}

/* thẻ bước: nền = màu bước pha trắng, cạnh dày cùng tông, số trong đĩa trắng */
.ek-tile{--ek-tile:${cat(6)};background:${tint(T, 30)};border:0;border-radius:26px;box-shadow:0 7px 0 ${TEDGE},${DROP_SM},${HI};
  transition:translate ${BASE} var(--ek-motion-ease-bounce,ease-out),background-color ${BASE},box-shadow ${BASE}}
.ek-tile-pic{background:${S};border:0;box-shadow:inset 0 -5px 7px color-mix(in srgb,${T} 32%,transparent)}
.ek-tile-num{top:-12px;left:-12px;min-width:36px;height:36px;background:${S};color:${INK};border:0;box-shadow:0 4px 0 ${TEDGE};font-size:19px}
.ek-tile[data-state="active"]{background:${tint(T, 62)};border:0;translate:0 -8px;z-index:2;
  box-shadow:0 11px 0 ${TEDGE},0 0 0 6px ${S},0 0 0 11px ${T},0 30px 30px ${SHADE(0.3)},${HI}}
.ek-tile[data-state="active"] .ek-tile-num,.ek-tl-node[data-state="active"] .ek-tile-num{background:${C.secondary};color:${INK};border:0;
  box-shadow:0 0 0 3px ${S},0 4px 0 3px ${dark(C.secondary)}}
[data-layout="grid"] .ek-tile[data-state="active"]{translate:0 -5px;
  box-shadow:0 9px 0 ${TEDGE},0 0 0 4px ${S},0 0 0 7px ${T},0 22px 24px ${SHADE(0.26)},${HI}}
.ek-tile[data-state="active"]::after{inset:-17px;border-radius:40px;border:3px solid ${T}}
.ek-tile[data-state="dim"]{background:${tint(T, 16)};border:0;box-shadow:0 4px 0 ${tint(T, 45)},${HI}}
.ek-tile[data-state="dim"] .ek-tile-num{background:${S};color:${C.inkSoft};border:0;box-shadow:0 3px 0 ${tint(T, 45)}}

/* mũi tên: ruột màu, vỏ trắng, bóng mềm (không còn vỏ mực) */
.ek-clay-arrow path:first-child{stroke:transparent}
.ek-clay-arrow path:last-child{stroke-width:8}
.ek-clay-arrow{filter:drop-shadow(0 3px 0 ${SHADE(0.3)})}
[data-arrow]>.ek-clay-arrow{filter:drop-shadow(0 0 1.5px ${SHADE(0.5)})}
[data-ek="cycle"] g[data-arrow]{filter:drop-shadow(0 0 .7px ${SHADE(0.45)})}
[data-ek="cycle"] g[data-arrow] path:first-child,[data-ek="cycle"] g[data-arrow] path:last-child{stroke:${S}}

/* toán */
.ek-group{border:3px dashed color-mix(in srgb,${INK} 40%,${S})}
.ek-tray{background:${tint(C.secondary, 24)};border:0;border-radius:26px;padding:14px 14px 18px;
  box-shadow:inset 0 0 0 4px ${tint(C.secondary, 62)},inset 0 10px 14px ${S}}
.ek-eq-chip{border:0;border-radius:20px;box-shadow:0 6px 0 ${EDGE},${DROP_SM},${HI}}
.ek-eq-chip[data-unknown="true"]{background:${tint(C.accent, 40)};border:3px dashed ${dark(C.accent)};box-shadow:none}
.ek-eq-op,.ek-op{color:${INK}}
.ek-plate{border:0!important;box-shadow:inset 0 0 0 8px ${tint(T, 40)},inset 0 -10px 12px color-mix(in srgb,${T} 22%,transparent),0 7px 0 ${TEDGE},${DROP_SM}}
[data-ek="part_whole"] [data-ek-value]{border:0!important;box-shadow:0 7px 0 ${EDGE},${DROP_SM},${HI}!important}
[data-ek="part_whole"]>div>[data-ek-value]{box-shadow:0 7px 0 ${dark(C.secondary)},${DROP_SM},${HI}!important}
[data-ek="part_whole"] [data-ek-value="?"]{border:4px dashed ${dark(C.accent)}!important;box-shadow:none!important}
[data-ek="number_line"] svg ellipse{stroke:var(--ek-ill-leaf-shade,#2FA84F)}

/* phân số: các phần là khối đất sét nằm trong khay, rãnh chia thay cho viền mực */
[data-ek="fraction"] div[role="img"]{background:${GROOVE};border-radius:20px;box-shadow:0 7px 0 ${dark(GROOVE)},${DROP_SM}}
[data-ek="fraction"] div[data-shaded]{border-color:transparent!important;background-clip:padding-box!important}
[data-ek="fraction"] div[data-shaded="true"]{box-shadow:inset 0 6px 8px rgb(255 255 255 / .3),inset 0 -6px 0 ${SHADE(0.16)}}
[data-ek="fraction"] svg{overflow:visible;filter:drop-shadow(0 6px 0 ${dark(GROOVE)}) drop-shadow(0 12px 10px ${SHADE(0.16)})}
[data-ek="fraction"] svg>circle{stroke:none}
[data-ek="fraction"] svg path[data-shaded]{stroke:${GROOVE}}

/* đồng hồ: vành đỏ đất sét, mặt trắng, kim có vỏ cùng tông */
[data-ek="clock"] svg{overflow:visible;filter:drop-shadow(0 7px 0 ${dark("var(--ek-ill-red-shade,#E03E4E)")}) drop-shadow(0 14px 12px ${SHADE(0.2)})}
[data-ek="clock"] svg>circle{stroke:none}
[data-ek="clock"] [data-ek-hand="hour"] line:first-child{stroke:var(--ek-color-primary-strong,#1E40AF)}
[data-ek="clock"] [data-ek-hand="minute"] line:first-child{stroke:${dark(C.accentStrong)}}

/* so sánh: nút dấu + cái cân */
[data-ek="compare"] .ek-row>span[aria-label]{border:0!important;box-shadow:0 6px 0 ${dark(C.accent)},${DROP_SM},${HI}}
[data-ek="compare"] .ek-row>span[aria-label="vs"]{box-shadow:0 6px 0 ${EDGE},${DROP_SM},${HI}}
[data-ek-balance] rect:first-child{stroke:var(--ek-ill-brown-shade,#9A5F34)}
[data-ek-balance]>path{stroke:var(--ek-ill-stone-shade,#8F99AA)}
[data-ek-balance]>circle{stroke:var(--ek-color-secondary-strong,#E8A400)}

/* dòng thời gian: đĩa có cạnh dày theo màu của mốc */
${[1, 2, 3, 4, 5, 6, 7, 8].map((k) => `.ek-tl-node:nth-child(8n+${k}) .ek-tl-dot{--ek-tile:${cat(k)}}`).join("\n")}
.ek-tl-dot{box-shadow:0 6px 0 ${TEDGE},${DROP_SM}!important}
.ek-tl-node[data-state="active"] .ek-tl-dot{box-shadow:0 7px 0 ${dark(C.primary)},${ring(C.primary)},${DROP}!important}
.ek-tl-node[data-state="dim"] .ek-tl-dot{box-shadow:0 4px 0 ${tint(T, 45)}!important}
.ek-tl-dot .ek-tile-num{box-shadow:0 4px 0 ${TEDGE}}

/* quiz "Đố bé": khay lõm màu vàng nhạt, nút là thẻ đất sét */
.ek-quiz{background:${tint(C.secondary, 22)};border:0;box-shadow:inset 0 0 0 4px ${tint(C.secondary, 62)},inset 0 10px 14px ${S}}
.ek-quiz[data-state="solved"]{background:${tint(LEAF, 26)};box-shadow:inset 0 0 0 4px ${tint(LEAF, 75)},inset 0 10px 14px ${S}}
.ek-quiz-say{--ek-ec:${dark(C.secondary)};--ek-ring:0 0 0 4px ${S};
  background:radial-gradient(circle at 30% 22%,rgb(255 255 255 / .65) 0 9%,transparent 32%),${C.secondary}}
.ek-quiz-pic{border:0;box-shadow:0 5px 0 ${EDGE_PAPER},${DROP_SM}}
.ek-choice{--ek-tile:${cat(6)};--ek-ec:${TEDGE};background:${tint(T, 26)};border-radius:24px}
.ek-choice .ek-choice-pic{border:0;background:${S};box-shadow:inset 0 -5px 7px color-mix(in srgb,${T} 32%,transparent)}
.ek-choice-dots i{border:0;box-shadow:inset 0 -3px 0 ${SHADE(0.22)},inset 0 2px 2px rgb(255 255 255 / .5)}
.ek-choice[data-result="correct"]{--ek-ec:${dark(LEAF)};--ek-ring:${ring(C.success)};background:${tint(LEAF, 60)};box-shadow:${TAP_SHADOW};z-index:3}
.ek-choice[data-result="wrong"]{--ek-ec:transparent;background:color-mix(in srgb,${INK} 6%,${S});border:3px dashed color-mix(in srgb,${INK} 38%,${S});
  padding:9px 5px 7px;box-shadow:none;translate:0 4px;filter:grayscale(.85)}
.ek-choice[data-result="picked"]{--ek-ec:${tint(C.primary, 55)};background:${tint(C.primary, 22)}}
.ek-choice[data-hint]{--ek-ring:${ring(C.secondary)};box-shadow:${TAP_SHADOW}}
.ek-quiz-again,.ek-quiz-yay-badge{border:0;box-shadow:0 5px 0 ${EDGE_PAPER},${DROP_SM},${HI}}
.ek-quiz-yay-badge{box-shadow:0 5px 0 ${dark(C.secondary)},${DROP_SM},${HI}}
.ek-confetti>span,.ek-quiz-yay-burst>span{border-color:rgb(255 255 255 / .75)!important}

/* nhãn bộ phận */
.ek-tagdot{border:2.5px solid ${S};box-shadow:0 2px 0 ${SHADE(0.22)}}

/* ---------- trạng thái bước dùng chung cho 5 dạng hình: nhấc lên + vòng trắng + vòng màu ---------- */
.ek-syl-card,.ek-syl-word,.ek-sort-bin,.ek-measure-bar,.ek-graph-stack{
  transition:translate ${BASE} var(--ek-motion-ease-bounce,ease-out),box-shadow ${BASE},background-color ${BASE}}
.ek-syl-card[data-state="active"],.ek-syl-word[data-state="active"],.ek-sort-bin[data-state="active"],
.ek-measure-row[data-state="active"] .ek-measure-bar,.ek-graph-col[data-state="active"] .ek-graph-stack{
  box-shadow:0 9px 0 var(--ek-ec),0 0 0 5px ${S},0 0 0 9px var(--ek-tile,${C.primary}),${DROP};transform:none;translate:0 -6px;z-index:2}

/* ghép vần */
.ek-syl-card{--ek-ec:${dark(`var(--ek-tile,${cat(6)})`)};background:${tint(`var(--ek-tile,${cat(6)})`, 38)};border:0;border-radius:26px;
  box-shadow:0 7px 0 var(--ek-ec),${DROP_SM},${HI}}
.ek-syl-card[data-state="dim"]{background:${tint(`var(--ek-tile,${cat(6)})`, 14)};box-shadow:0 4px 0 ${tint(`var(--ek-tile,${cat(6)})`, 45)},${HI}}
.ek-syl-tone{--ek-ec:${dark(C.accent)};background:${tint(C.accent, 40)}}
.ek-syl-word{--ek-ec:${EDGE};border:0;border-radius:30px;box-shadow:0 8px 0 var(--ek-ec),${DROP_SM},${HI}}
.ek-syl-word[data-hidden]{background:${tint(C.accent, 30)};border:4px dashed ${dark(C.accent)};box-shadow:none}

/* phân loại */
.ek-sort-bin{--ek-ec:${TEDGE};border:0;border-radius:28px;box-shadow:0 8px 0 var(--ek-ec),${DROP_SM}}
.ek-sort-head{border-bottom:0;background:${tint(T, 50)};box-shadow:${HI}}
.ek-sort-sign{border:0;box-shadow:0 4px 0 ${TEDGE}}
.ek-sort-items li{border:0;box-shadow:0 4px 0 ${tint(T, 55)},0 7px 10px ${SHADE(0.12)}}
.ek-sort-bin[data-state="dim"]{--ek-ec:${tint(T, 45)};box-shadow:0 5px 0 var(--ek-ec),${DROP_SM}}

/* đo dài – cao: thanh là dãy khối đất sét, vạch chia cùng tông */
.ek-measure-bar{--ek-ec:${TEDGE};border-radius:14px;box-shadow:0 6px 0 var(--ek-ec),${DROP_SM}}
.ek-measure-bar i{border:0;margin-left:0;box-shadow:inset 0 5px 6px rgb(255 255 255 / .55),inset -2.5px 0 0 ${TEDGE}}
.ek-measure-bar i:first-child{border-radius:14px 0 0 14px}
.ek-measure-bar i:last-of-type{border-radius:0 14px 14px 0;box-shadow:inset 0 5px 6px rgb(255 255 255 / .55)}
.ek-measure-bar i:only-of-type{border-radius:14px}
.ek-measure-num{background:${S};color:${INK};border:0;box-shadow:0 4px 0 ${TEDGE}}
.ek-measure-row[data-state="dim"] .ek-measure-bar{--ek-ec:${tint(T, 45)};box-shadow:0 4px 0 var(--ek-ec)}
.ek-measure-row[data-state="dim"] .ek-measure-bar i{box-shadow:inset -2.5px 0 0 ${tint(T, 55)}}
.ek-measure-row[data-state="dim"] .ek-measure-bar i:last-of-type{box-shadow:none}
.ek-ruler-scale{border:0;border-radius:10px;box-shadow:0 6px 0 var(--ek-ill-sun-shade,#F5A524),${DROP_SM},inset 0 5px 6px rgb(255 255 255 / .55)}
.ek-measure--h .ek-measure-bar i{margin:0;box-shadow:inset 5px 0 6px rgb(255 255 255 / .45),inset 0 2.5px 0 ${TEDGE}}
.ek-measure--h .ek-measure-bar i:first-child{border-radius:0 0 14px 14px}
.ek-measure--h .ek-measure-bar i:last-of-type{border-radius:14px 14px 0 0;box-shadow:inset 5px 0 6px rgb(255 255 255 / .45)}
.ek-measure--h .ek-measure-bar i:only-of-type{border-radius:14px}
.ek-measure--h .ek-measure-row[data-state="dim"] .ek-measure-bar i{box-shadow:inset 0 2.5px 0 ${tint(T, 55)}}
.ek-measure--h .ek-measure-row[data-state="dim"] .ek-measure-bar i:last-of-type{box-shadow:none}

/* biểu đồ tranh */
.ek-graph-stack{--ek-ec:${TEDGE};border:0;border-radius:22px 22px 14px 14px;box-shadow:0 6px 0 var(--ek-ec),${DROP_SM},${HI}}
.ek-graph-col[data-state="dim"] .ek-graph-stack{--ek-ec:${tint(T, 45)};box-shadow:0 4px 0 var(--ek-ec),${HI}}
.ek-graph-num{background:${S};color:${INK};box-shadow:0 5px 0 ${TEDGE},${DROP_SM}}
.ek-graph-num[data-hidden]{background:${tint(C.accent, 40)};color:${INK};border:3px dashed ${dark(C.accent)};box-shadow:none}

/* chuỗi thức ăn: dải cỏ đất sét thay cho vạch mực */
.ek-chain{position:relative;background:none;padding-bottom:34px;column-gap:16px}
.ek-chain-link{position:relative;z-index:3}
.ek-chain-node .ek-tile[data-state="active"]::after{border-radius:90px 90px 40px 40px}
.ek-chain::before{content:"";position:absolute;left:0;right:0;bottom:6px;height:14px;border-radius:999px;background:var(--ek-ill-leaf,#69DB7C);
  box-shadow:0 5px 0 var(--ek-ill-leaf-shade,#2FA84F),inset 0 4px 4px rgb(255 255 255 / .5)}

@media (max-width:560px){
  .ek-scene-icon{width:56px;height:56px}
  .ek-tile[data-state="active"]{translate:0 -5px}
}
@media (prefers-reduced-motion:reduce){
  .ek-tap,.ek-tile,.ek-syl-card,.ek-syl-word,.ek-sort-bin,.ek-measure-bar,.ek-graph-stack{transition:none}
}

/* ---------- một mặt phẳng duy nhất (2026-12-02) ----------
   Trước: bảng giấy → phông cảnh của Scene → tấm trắng → hình (3 lớp nền lồng nhau, rối mắt).
   Nay: bảng giấy của app là nền DUY NHẤT; Scene không vẽ phông, tấm chứa hình trong suốt.
   Chỉ câu đố còn là một thẻ riêng vì đó là vùng bé bấm. */
.ek-scene>.ek-backdrop{display:none}
.ek-scene{padding:0;gap:var(--ek-space-4,16px)}
.ek-panel:not(.ek-quiz){background:transparent;border:0;box-shadow:none;border-radius:0;padding:0}
/* vòng tròn: thẻ bước nhô ra ngoài khung vòng → chừa chỗ để không đè lên tiêu đề / hình bên dưới */
.ek-panel[data-ek="cycle"]{padding:0 0 40px}
.ek-panel[data-ek="cycle"] .ek-panel-title{margin-bottom:40px}

/* ---------- Diorama: sa bàn 3D + hàng thẻ bước ---------- */
.ek-dio{width:100%;display:flex;flex-direction:column;align-items:center;gap:var(--ek-space-3,12px)}
.ek-dio[data-mode="2d"][data-loop]{padding:40px 0}
.ek-dio-view{position:relative;width:100%;aspect-ratio:16/10;max-height:min(58vh,560px);border-radius:26px;overflow:hidden;
  background:linear-gradient(180deg,#bfe6ff 0%,#e6f6ff 58%,#fff6dc 100%);box-shadow:0 8px 0 ${EDGE},${DROP},${HI};
  touch-action:pan-y;cursor:grab}
.ek-dio-view:active{cursor:grabbing}
.ek-dio-view>canvas{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1}
/* nền trời: engine đặt data-sky; hai lớp phủ mờ dần vào / ra để chuyển ngày → hoàng hôn → đêm */
.ek-dio-view::before,.ek-dio-view::after{content:"";position:absolute;inset:0;z-index:0;opacity:0;pointer-events:none;transition:opacity 1.4s ease}
.ek-dio-view::before{background:linear-gradient(180deg,#6f8fd8 0%,#ffb08a 56%,#ffe2a8 100%)}
.ek-dio-view::after{background:linear-gradient(180deg,#10173a 0%,#232e66 58%,#3a4a8a 100%)}
.ek-dio-view[data-sky="sunset"]::before,.ek-dio-view[data-sky="night"]::after{opacity:1}
.ek-dio-frame{position:relative;width:100%}
.ek-dio[data-mode="2d"]>.ek-dio-frame{position:absolute;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none}
/* thẻ bước: chỉ số + hình, nằm đè ở mép dưới sa bàn (không chiếm thêm diện tích) */
.ek-dio-steps{list-style:none;margin:0;padding:0;position:absolute;left:0;right:0;bottom:12px;z-index:2;display:flex;justify-content:center;
  gap:12px;pointer-events:none}
.ek-dio-chip{pointer-events:auto;position:relative;display:grid;place-items:center;width:56px;height:56px;padding:0;border-radius:999px;
  background:${S};--ek-ec:${TEDGE}}
.ek-dio-num{position:absolute;top:-7px;left:-7px;display:grid;place-items:center;width:24px;height:24px;border-radius:999px;
  background:${T};color:${INK};box-shadow:0 0 0 2px ${S};font-weight:800;font-size:14px;line-height:1}
.ek-dio-chip[aria-current="step"]{background:${tint(T, 55)};--ek-ring:${ring(C.primary)};translate:0 -4px}
.ek-dio-chip[aria-current="step"] .ek-dio-num{background:${C.secondary}}
/* câu đố chạm vào vật: không chữ, chỉ nút loa (và thẻ hình ở bản 2D) */
.ek-dio{position:relative}
.ek-dio-quiz[data-picks="hidden"]{position:absolute;left:12px;bottom:12px;z-index:2}
.ek-dio-say{width:56px;height:56px}
.ek-dio[data-quiz="ask"] .ek-dio-say{animation:ek-say 2.4s ease-in-out 3}
.ek-dio-quiz[data-picks="cards"]{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:16px;width:100%}
.ek-dio-picks{display:flex;flex-wrap:wrap;justify-content:center;gap:14px}
.ek-dio-pick.ek-tap{display:grid;place-items:center;width:92px;height:92px;padding:0;border-radius:26px;background:${S}}
.ek-dio-pick[data-result="correct"]{background:${tint(LEAF, 45)};--ek-ec:${dark(LEAF)};--ek-ring:${ring(C.success)}}
.ek-dio-pick[data-result="wrong"]{opacity:.42}
`;

export function EdukitV4Styles() {
  return (
    <style href="proannie-edukit-v4" precedence="default">
      {EDUKIT_V4_CSS}
    </style>
  );
}
