/**
 * Chụp mọi trạng thái của màn bé dùng ở nhiều cỡ máy và đo lỗi giao diện. Cần dev server đang chạy.
 *   node scripts/ui-audit.mjs <thư mục ra> [--url http://localhost:3000] [--only talk-hero,lesson] [--sizes tablet,phone]
 * Ra: <state>.<size>.png + report.json (chữ đè, chữ bị che/cắt, tràn màn, nút nhỏ, số từ, số tranh/icon). Chỉ dùng ?mock=1 nên không tốn lượt AI.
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
  const W = innerWidth, H = innerHeight, bad = [], modal = document.querySelector("[aria-modal=true]");
  const shown = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.visibility === "hidden" || s.display === "none" || +s.opacity < 0.15) return false; } return true; };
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
    const cover = pts.map(([x, y]) => document.elementFromPoint(x, y)).filter((e) => e && !e.contains(a.el) && !a.el.contains(e) && !(e.closest("button,label,a") && e.closest("button,label,a") === a.el.closest("button,label,a")));
    if (cover.length) bad.push({ kind: "chữ bị che", what: a.t, by: String(cover[0].className?.baseVal ?? cover[0].className ?? cover[0].tagName).slice(0, 60) });
    if (a.size < 16) bad.push({ kind: "chữ nhỏ", what: a.t, px: Math.round(a.size * 10) / 10 });
    for (let e = a.el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (/hidden|clip/.test(s.overflow + s.overflowX + s.overflowY)) { const q = e.getBoundingClientRect(); if (a.r > q.right + 3 || a.b > q.bottom + 5 || a.x < q.left - 3 || a.y < q.top - 5) { bad.push({ kind: "chữ bị cắt", what: a.t }); } break; } }
  }
  const btns = [...document.querySelectorAll("button,a,[role=button]")].filter((e) => shown(e) && !e.closest("nextjs-portal") && !/OpenUI/.test(e.getAttribute("aria-label") ?? "") && (!modal || modal.contains(e)));
  for (const e of btns) { const q = e.getBoundingClientRect(); if (q.width > 2 && q.bottom > 0 && q.top < H && Math.min(q.width, q.height) < 60) bad.push({ kind: "nút nhỏ", what: e.getAttribute("aria-label") ?? e.textContent.trim().slice(0, 40), px: Math.round(Math.min(q.width, q.height)) }); }
  const svgs = [...document.querySelectorAll("svg")].filter((e) => { const q = e.getBoundingClientRect(); return shown(e) && q.width > 8 && q.bottom > 0 && q.top < H && !e.closest("nextjs-portal"); });
  return { words: vis.map((a) => a.t).join(" ").split(/\s+/).filter(Boolean).length, icons: svgs.length, buttons: btns.length, scroll: document.documentElement.scrollHeight > H + 4, bad };
}

const talk = (q) => `/talk?mock=1${q ? `&q=${encodeURIComponent(q)}` : ""}`;
const click = (sel) => `document.querySelector(${JSON.stringify(sel)})?.click()`;
const phase = (p) => `document.querySelector('.pa-talk')?.dataset.doing===${JSON.stringify(p)}`;
/** Mỗi trạng thái: url, việc cần làm, điều kiện chờ, thời gian lắng. */
const STATES = {
  consent: { url: "/", fresh: true, settle: 2500 },
  "talk-hero": { url: talk(), settle: 1800 },
  "talk-thinking": { url: talk(), run: [click('[aria-label^="Hỏi: Vì sao trời mưa"]')], settle: 350 },
  "talk-rain": { url: talk("Vì sao trời mưa?"), until: "!!document.querySelector('.pa-stage [data-ek]')", settle: 7000 },
  "talk-sum": { url: talk("3 cộng 2 bằng mấy?"), until: "!!document.querySelector('.pa-stage [data-ek]')", settle: 7000 },
  "talk-frog": { url: talk("Con ếch lớn lên thế nào?"), until: "!!document.querySelector('.pa-stage [data-ek]')", settle: 7000 },
  "talk-info": { url: talk(), run: [click('[aria-label="Thông tin cho ba mẹ"]')], settle: 600 },
  "lesson-material": { url: talk(), run: [click('[aria-label="Làm cùng Annie: Vẽ con mèo"]')], until: "document.querySelector('.pa-talk')?.dataset.part==='material' && " + phase("waiting"), settle: 300 },
  "lesson-step": { url: talk(), run: [click('[aria-label="Làm cùng Annie: Vẽ ngôi nhà"]')], until: phase("waiting"), then: [click('[aria-label="Xong rồi"]')], until2: "document.querySelector('.pa-talk')?.dataset.part==='step' && " + phase("waiting"), settle: 400 },
  howto: { url: "/howto?mock=1", settle: 2500 },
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
      script = (await cmd("Page.addScriptToEvaluateOnNewDocument", { source: s.fresh ? "localStorage.clear()" : 'localStorage.setItem("proannie.parentConsent.v1","audit")' })).identifier;
      await cmd("Page.navigate", { url: URL0 + s.url });
      await sleep(400);
      await until("document.readyState==='complete' && (!document.querySelector('.pa-talk') || (document.querySelector('.pa-talk').dataset.mode!=='loading' && document.querySelector('.pa-talk').dataset.world==='on'))", 15000);
      if (s.run) { await sleep(500); for (const r of s.run) await ev(r); }
      let ok = !s.until || (await until(s.until, 20000));
      if (s.then) for (const r of s.then) await ev(r);
      if (s.until2) ok = (await until(s.until2, 20000)) && ok;
      await sleep(s.settle);
      const m = (await ev(`(${measure})()`)) ?? { bad: [{ kind: "không đo được" }] };
      if (!ok) m.bad.push({ kind: "không tới được trạng thái" });
      for (const e of errs) m.bad.push({ kind: "lỗi JS", what: e });
      fs.writeFileSync(path.join(OUT, `${name}.${size}.png`), Buffer.from((await cmd("Page.captureScreenshot", { format: "png" })).data, "base64"));
      rows.push({ state: name, size, ...m });
    }
  } finally { ws?.close(); chrome.kill(); }
  return rows;
}

const all = [];
for (let i = 0; i < sizes.length; i += 3) all.push(...(await Promise.all(sizes.slice(i, i + 3).map(browser))).flat());
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(all, null, 1));
const sum = {};
for (const r of all) for (const b of r.bad) (sum[b.kind] ??= []).push(`${r.state}.${r.size}: ${b.what ?? ""}${b.px ? ` (${b.px}px)` : ""}${b.by ? ` ← ${b.by}` : ""}`);
for (const [k, v] of Object.entries(sum)) console.log(`\n## ${k}: ${v.length}\n${v.slice(0, 14).join("\n")}`);
console.log("\nsố từ / icon:", all.map((r) => `${r.state}.${r.size} ${r.words}/${r.icons}`).join("  "));
