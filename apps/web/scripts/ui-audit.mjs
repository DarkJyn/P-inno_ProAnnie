/**
 * Chụp mọi trạng thái của màn bé dùng ở nhiều cỡ máy và đo lỗi giao diện. Cần dev server đang chạy.
 *   node scripts/ui-audit.mjs <thư mục ra> [--url http://localhost:3000] [--only talk-hero,lesson-step] [--sizes tablet,phone]
 * Ra: <state>.<size>.png + report.json (chữ đè, chữ bị che/cắt, tràn màn, nút nhỏ, số từ, số tranh/icon, mức vẽ 3D).
 * Cảnh nào vượt ngân sách vẽ (canvas `data-load` ghi "VƯỢT") thì thoát mã 1. Chỉ dùng ?mock=1 nên không tốn lượt AI.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const OUT = path.resolve(argv[0]?.startsWith("--") ? "ui-audit" : (argv[0] ?? "ui-audit"));
const URL0 = opt("url", "http://localhost:3000");
const CHROME = process.env.CHROME ?? ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
const SIZES = { tablet: [1280, 800], portrait: [800, 1280], small: [1024, 768], phone: [390, 844], desktop: [1920, 1080] };
const sizes = opt("sizes", Object.keys(SIZES).join(",")).split(",");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

/** Chạy trong trang: tìm các lỗi nhìn thấy được. */
function measure() {
  const W = innerWidth, H = innerHeight, bad = [];
  const shown = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.visibility === "hidden" || s.display === "none" || +s.opacity < 0.15) return false; } return true; };
  // chỉ hộp thoại đang HIỆN mới che phần còn lại (công cụ dev có thể để sẵn một hộp ẩn)
  const modal = [...document.querySelectorAll("[aria-modal=true]")].find(shown);
  const texts = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, t = n.data.trim(), el = n.parentElement;
    if (!t || !el || (modal && !modal.contains(el)) || el.closest("script,style,noscript,nextjs-portal,.vd,[class*=openui-inspect]") || !shown(el)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const b = r.getBoundingClientRect();
    if (b.width < 3 || b.height < 3 || b.width <= 1) continue;
    texts.push({ t: t.slice(0, 50), el, x: b.left, y: b.top, r: b.right, b: b.bottom, size: parseFloat(getComputedStyle(el).fontSize) });
  }
  const vis = texts.filter((a) => a.r > 0 && a.b > 0 && a.x < W && a.y < H);
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
    const a = vis[i], b = vis[j]; if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.x, b.x), h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
    if (w > 3 && h > 4 && w * h > 0.08 * Math.min((a.r - a.x) * (a.b - a.y), (b.r - b.x) * (b.b - b.y))) bad.push({ kind: "chữ đè chữ", what: `"${a.t}" × "${b.t}"`, px: Math.round(w * h) });
  }
  for (const a of vis) {
    if (a.x < -2 || a.r > W + 2) bad.push({ kind: "chữ tràn màn", what: a.t });
    const pts = [[0.1, 0.5], [0.5, 0.5], [0.9, 0.5]].map(([u, v]) => [a.x + (a.r - a.x) * u, a.y + (a.b - a.y) * v]).filter(([x, y]) => x > 0 && y > 0 && x < W && y < H);
    // Canvas và nút trong suốt nằm DƯỚI chữ (chữ ở mép bàn không nhận chạm nên elementFromPoint xuyên qua nó).
    const cover = pts.map(([x, y]) => document.elementFromPoint(x, y)).filter((e) => e && !(e.closest(".dk-world,.dk-spots") && a.el.closest(".dk-caption")) && !e.contains(a.el) && !a.el.contains(e) && !(e.closest("button,label,a") && e.closest("button,label,a") === a.el.closest("button,label,a")));
    if (cover.length) bad.push({ kind: "chữ bị che", what: a.t, by: String(cover[0].className?.baseVal ?? cover[0].className ?? cover[0].tagName).slice(0, 60) });
    if (a.size < 16) bad.push({ kind: "chữ nhỏ", what: a.t, px: Math.round(a.size * 10) / 10 });
    for (let e = a.el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (/hidden|clip/.test(s.overflow + s.overflowX + s.overflowY)) { const q = e.getBoundingClientRect(); if (a.r > q.right + 3 || a.b > q.bottom + 5 || a.x < q.left - 3 || a.y < q.top - 5) { bad.push({ kind: "chữ bị cắt", what: a.t }); } break; } }
  }
  // Câu nói phải nằm trong rãnh khắc của mép bàn 3D (vẽ trong canvas nên đo theo công thức của room.ts).
  if (document.querySelector(".pa-talk")?.dataset.world === "on") {
    const groove = Math.max(14, Math.min(W * 0.12, 150));
    for (const a of vis) if (a.el.closest(".dk-caption") && (a.x < groove + 4 || a.r > W - groove - 4)) bad.push({ kind: "chữ ra ngoài mép khắc", what: a.t, px: Math.round(Math.max(groove - a.x, a.r - (W - groove))) });
  }
  // Tương phản chữ trên nút có nền đặc (chuẩn AA 4,5:1; chữ to 3:1).
  const rgb = (c) => (c.match(/[\d.]+/g) ?? []).map(Number);
  const lum = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const a of vis) {
    const btn = a.el.closest("button,a");
    if (!btn || btn.disabled) continue;
    const back = rgb(getComputedStyle(btn).backgroundColor);
    if (back.length < 3 || back[3] === 0) continue;
    const l1 = lum(rgb(getComputedStyle(a.el).color)), l2 = lum(back), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    if (ratio < (a.size >= 18.6 ? 3 : 4.5)) bad.push({ kind: "tương phản thấp", what: a.t, by: ratio.toFixed(1) });
  }
  const btns = [...document.querySelectorAll("button,a,[role=button]")].filter((e) => shown(e) && !e.closest("nextjs-portal") && !/OpenUI/.test(e.getAttribute("aria-label") ?? "") && (!modal || modal.contains(e)));
  for (const e of btns) { const q = e.getBoundingClientRect(); if (q.width > 2 && q.bottom > 0 && q.top < H && Math.min(q.width, q.height) < 60) bad.push({ kind: "nút nhỏ", what: e.getAttribute("aria-label") ?? e.textContent.trim().slice(0, 40), px: Math.round(Math.min(q.width, q.height)) }); }
  const svgs = [...document.querySelectorAll("svg")].filter((e) => { const q = e.getBoundingClientRect(); return shown(e) && q.width > 8 && q.bottom > 0 && q.top < H && !e.closest("nextjs-portal"); });
  // Lõi 3D ghi khung nặng nhất của cảnh lên canvas (chỉ ở bản dev): quá 150 lệnh vẽ / 200k tam giác là lỗi.
  const load = document.querySelector("canvas.dk-world")?.dataset.load ?? null;
  if (load?.includes("VƯỢT")) bad.push({ kind: "vượt ngân sách vẽ", what: load });
  return { load, words: vis.map((a) => a.t).join(" ").split(/\s+/).filter(Boolean).length, icons: svgs.length, buttons: btns.length, scroll: document.documentElement.scrollHeight > H + 4, bad };
}

const talk = (q) => `/talk?mock=1${q ? `&q=${encodeURIComponent(q)}` : ""}`;
/** Nút theo tên đọc (nút trong suốt của bàn 3D) hoặc theo chữ (nút thường khi không có 3D). */
const button = (label) => `[...document.querySelectorAll('button:not([disabled])')].find((b)=>(b.getAttribute('aria-label')??b.textContent.trim())===${JSON.stringify(label)})`;
/** Chạm một nút: nút HTML trong suốt của bàn 3D chỉ có sau khi cảnh dựng xong nên phải chờ. */
const click = (label) => ({ wait: `!!(${button(label)})`, do: `(${button(label)}).click()` });
/** Chạm một phần tử theo bộ chọn CSS. */
const press = (css) => ({ wait: `!!document.querySelector(${JSON.stringify(css)})`, do: `document.querySelector(${JSON.stringify(css)}).click()` });
const wait = (cond) => ({ wait: cond });
const root = "document.querySelector('.pa-talk')";
const at = (part, phase) => wait(`${root}?.dataset.part===${JSON.stringify(part)} && ${root}.dataset.doing===${JSON.stringify(phase)}`);
const answer = wait(`${root}?.dataset.scene==='lesson'`);
const quiet = wait(`${root}?.dataset.voice==='listening'`);
/** Bấm chuông (hoặc nút "Xong rồi") mỗi khi tới lượt bé, cho tới khi đúng điều kiện. */
const ringUntil = (cond) => ({ until: cond, do: `${root}.dataset.doing==='waiting' && (${button("Xong rồi")})?.click()` });
const drawing = [click("Làm cùng Annie: Vẽ con mèo"), at("material", "waiting"), ringUntil(`${root}.dataset.part==='step' && ${root}.dataset.doing==='demo'`)];
/** Đáp án của câu đố mưa là các vật ngay trong cảnh: nút trong suốt mang tên đáp án. */
const pick = (label) => press(`.dk-spot[aria-label="${label}"]`);
const emptyTap = `(()=>{const c=document.querySelector('canvas.dk-world'),o={bubbles:true,pointerId:7,button:0,clientX:innerWidth/2,clientY:24};c.dispatchEvent(new PointerEvent('pointerdown',o));c.dispatchEvent(new PointerEvent('pointerup',o))})()`;
/** Mỗi trạng thái: url, chuỗi bước (chờ / chạm), thời gian lắng. */
const STATES = {
  consent: { url: "/", fresh: true, settle: 3000 },
  "talk-hero": { url: talk(), settle: 2500 },
  "talk-thinking": { url: talk(), steps: [click("Hỏi: Vì sao trời mưa?")], settle: 250 },
  "talk-rain": { url: talk("Vì sao trời mưa?"), steps: [answer], settle: 5000 },
  "talk-rain-quiz": { url: talk("Vì sao trời mưa?"), steps: [answer, quiet], settle: 2500 },
  "talk-plant-quiz": { url: talk("Cây lớn lên như thế nào?"), steps: [answer, quiet], settle: 9000 },
  "talk-candy-quiz": { url: talk("Chia đều 6 cái kẹo cho 2 bạn"), steps: [answer, quiet], settle: 3000 },
  "talk-clock-quiz": { url: talk("Xem đồng hồ thế nào?"), steps: [answer, quiet], settle: 3000 },
  "talk-compare-quiz": { url: talk("Số nào lớn hơn, 5 hay 3?"), steps: [answer, quiet], settle: 3000 },
  "talk-sum": { url: talk("3 cộng 2 bằng mấy?"), steps: [answer], settle: 6000 },
  "talk-frog": { url: talk("Con ếch lớn lên thế nào?"), steps: [answer], settle: 6000 },
  "talk-listening": { url: talk(), steps: [click("Nói chuyện với Annie")], settle: 2000 },
  "talk-quiz-right": { url: talk("Vì sao trời mưa?"), steps: [answer, quiet, pick("Đám mây")], settle: 700 },
  "talk-quiz-wrong": { url: talk("Vì sao trời mưa?"), steps: [answer, quiet, pick("Biển")], settle: 350 },
  "talk-quiz-again": { url: talk("Vì sao trời mưa?"), steps: [answer, quiet, pick("Biển"), wait(`document.querySelector('.dk-caption')?.textContent.includes("Mưa rơi từ đâu") && ${root}.dataset.voice==='listening'`)], settle: 2500 },
  "talk-info": { url: talk(), steps: [click("Thông tin cho ba mẹ")], settle: 800 },
  "lesson-material": { url: talk(), steps: [click("Làm cùng Annie: Vẽ con mèo"), at("material", "waiting")], settle: 1500 },
  "lesson-step": { url: talk(), steps: [click("Làm cùng Annie: Vẽ ngôi nhà"), at("material", "waiting"), click("Xong rồi"), at("step", "waiting")], settle: 1500 },
  // Lời cũ dặn "chạm vào màn hình": chạm chỗ tường trống trong lượt của bé cũng sang bước sau.
  "lesson-empty-tap": { url: talk(), steps: [click("Làm cùng Annie: Vẽ ngôi nhà"), at("material", "waiting"), { wait: "true", do: emptyTap }, at("step", "waiting")], settle: 500 },
  "lesson-star": { url: talk(), steps: [click("Làm cùng Annie: Gấp ngôi sao"), at("material", "waiting"), click("Xong rồi"), at("step", "waiting")], settle: 1500 },
  "lesson-drawing": { url: talk(), steps: drawing, settle: 900 },
  "lesson-done": { url: talk(), steps: [click("Làm cùng Annie: Vẽ con mèo"), ringUntil(`['ending','share'].includes(${root}.dataset.doing)`)], settle: 1500 },
  "fallback-hero": { url: talk(), nogl: true, settle: 1500 },
  "fallback-rain": { url: talk("Vì sao trời mưa?"), nogl: true, steps: [answer, quiet], settle: 800 },
  "fallback-lesson": { url: talk(), nogl: true, steps: drawing, settle: 900 },
  "fallback-consent": { url: "/", nogl: true, fresh: true, settle: 1500 },
  howto: { url: "/howto?mock=1", settle: 3000 },
  "howto-guide": { url: "/howto?mock=1&q=" + encodeURIComponent("Gấp ngôi sao may mắn bằng giấy") + "&step=2", settle: 4000 },
  parents: { url: "/parents", settle: 800 },
};
const states = opt("only", Object.keys(STATES).join(",")).split(",");

async function browser(size) {
  const [w, h] = SIZES[size];
  const profile = fs.mkdtempSync(path.join(tmpdir(), "pa-ui-"));
  let port = 0; // để Chrome tự chọn cổng trống
  const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--enable-unsafe-swiftshader", `--window-size=${w},${h}`, "about:blank"], { stdio: "ignore" });
  const rows = [];
  let ws;
  try {
    let tab;
    for (let i = 0; i < 60 && !tab; i++) { await sleep(250); try { port ||= +fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]; tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
    ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0; const wait = new Map(); let errs = [];
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d.result ?? d.error); wait.delete(d.id); } if (d.method === "Runtime.exceptionThrown") errs.push(String(d.params.exceptionDetails.exception?.description).slice(0, 200)); };
    const cmd = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (e) => (await cmd("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true, userGesture: true })).result?.value;
    const until = async (cond, ms) => { for (let t = 0; t < ms; t += 200) { if (await ev(`!!(${cond})`)) return true; await sleep(200); } return false; };
    await cmd("Page.enable"); await cmd("Runtime.enable");
    await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 500 });
    let script;
    for (const name of states) {
      const s = STATES[name]; errs = [];
      if (script) await cmd("Page.removeScriptToEvaluateOnNewDocument", { identifier: script });
      // nogl: giả máy không có WebGL để soi giao diện dự phòng.
      const noGl = s.nogl ? ";const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:g.call(this,t,...a)}" : "";
      // Huy hiệu của máy chủ dev (Next, OpenUI devtools) không có trong bản production: ẩn đi cho ảnh đúng sản phẩm.
      const noDev = ';addEventListener("DOMContentLoaded",()=>document.head.insertAdjacentHTML("beforeend","<style>nextjs-portal,[data-openui-devtools-auto-mount],[aria-label*=OpenUI]{display:none!important}</style>"))';
      script = (await cmd("Page.addScriptToEvaluateOnNewDocument", { source: (s.fresh ? "localStorage.clear()" : 'localStorage.setItem("proannie.parentConsent.v2","audit")') + noDev + noGl })).identifier;
      await cmd("Page.navigate", { url: URL0 + s.url });
      await sleep(400);
      const drawn = s.nogl ? "document.querySelector('.dk-plain')" : "document.querySelector('.pa-talk').dataset.world==='on'";
      await until(`document.readyState==='complete' && (!document.querySelector('.pa-talk') || (document.querySelector('.pa-talk').dataset.mode!=='loading' && ${drawn}))`, 30000);
      let ok = true;
      for (const step of s.steps ?? []) {
        if (step.until) {
          let done = false;
          for (let t = 0; t < 60000 && !done; t += 300) {
            done = await ev(`!!(${step.until})`);
            if (!done) { await ev(step.do); await sleep(300); }
          }
          ok = done && ok;
        } else {
          ok = (await until(step.wait, 30000)) && ok;
          if (ok && step.do) await ev(step.do);
        }
        if (!ok) break;
      }
      await sleep(s.settle);
      const m = (await ev(`(${measure})()`)) ?? { bad: [{ kind: "không đo được" }] };
      if (!ok) m.bad.push({ kind: "không tới được trạng thái" });
      for (const e of errs) m.bad.push({ kind: "lỗi JS", what: e });
      fs.writeFileSync(path.join(OUT, `${name}.${size}.png`), Buffer.from((await cmd("Page.captureScreenshot", { format: "png" })).data, "base64"));
      rows.push({ state: name, size, ...m });
    }
  } finally { ws?.close(); chrome.kill(); await sleep(600); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {} }
  return rows;
}

const all = [];
for (let i = 0; i < sizes.length; i += 3) all.push(...(await Promise.all(sizes.slice(i, i + 3).map(browser))).flat());
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(all, null, 1));
const sum = {};
for (const r of all) for (const b of r.bad) (sum[b.kind] ??= []).push(`${r.state}.${r.size}: ${b.what ?? ""}${b.px ? ` (${b.px}px)` : ""}${b.by ? ` ← ${b.by}` : ""}`);
for (const [k, v] of Object.entries(sum)) console.log(`\n## ${k}: ${v.length}\n${v.slice(0, 14).join("\n")}`);
if (sum["vượt ngân sách vẽ"]) process.exitCode = 1;
console.log("\nmức vẽ:", all.filter((r) => r.load).map((r) => `${r.state}.${r.size} ${r.load}`).join("  |  "));
console.log("\nsố từ / icon:", all.map((r) => `${r.state}.${r.size} ${r.words}/${r.icons}`).join("  "));
