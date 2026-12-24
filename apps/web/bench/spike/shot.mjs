// Mở Chrome ẩn với hồ sơ riêng, hỏi một câu ở /talk?turn=1 rồi chụp theo từng nhịp. node shot.mjs <tên> <cổng> <giây> <câu hỏi>
import { spawn } from "node:child_process"; import fs from "node:fs";
const [name, port, secs, q] = process.argv.slice(2); const OUT = "D:/tmp/annie/turn-shots";
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${OUT}/profile-${port}`, "--window-size=1280,800", "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--no-first-run", "--use-angle=d3d11", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let page; for (let i = 0; i < 40 && !page; i++) { await sleep(250); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const wait = new Map(); const t0 = Date.now(); const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(5), name, ...a);
  const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) return void (wait.get(d.id)?.(d.result), wait.delete(d.id));
    if (d.method === "Runtime.consoleAPICalled") { const s = d.params.args.map((a) => a.value ?? a.description ?? "").join(" "); if (/\[turn\]/.test(s) || d.params.type === "error") log(d.params.type, s.slice(0, 260)); }
    if (d.method === "Runtime.exceptionThrown") log("EXC", d.params.exceptionDetails.exception?.description?.slice(0, 200));
    if (d.method === "Network.requestWillBeSent" && /api\/|\.mp3/.test(d.params.request.url)) log("req", d.params.request.url.replace("http://localhost:3000", "")); };
  for (const m of ["Runtime.enable", "Network.enable", "Page.enable"]) await send(m);
  await send("Page.navigate", { url: `http://localhost:3000/talk?turn=1&typing=1&consent=1&q=${encodeURIComponent(q)}` });
  let last = "", n = 0;
  while (Date.now() - t0 < secs * 1000) {
    await sleep(500); const r = await send("Runtime.evaluate", { expression: "document.body.innerText.replace(/\\s+/g,' ').slice(0,300)" }); const text = r?.result?.value ?? "";
    if (text !== last && Date.now() - t0 > 0) { last = text; }
    if ((Date.now() - t0) / 3000 > n) { n++; const s = await send("Page.captureScreenshot", { format: "jpeg", quality: 60 }); fs.writeFileSync(`${OUT}/${name}-${String(n).padStart(2, "0")}.jpg`, Buffer.from(s.data, "base64")); log("shot", n, "|", last); }
  }
} finally { chrome.kill(); }
