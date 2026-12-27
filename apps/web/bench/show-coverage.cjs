// node bench/show-coverage.cjs [set…]  : in gọn kết quả độ phủ để đọc bằng mắt. --bad: chỉ câu trượt.
const fs = require("fs"), path = require("path"), args = process.argv.slice(2), bad = args.includes("--bad");
for (const set of args.filter((a) => !a.startsWith("--")).concat(args.some((a) => !a.startsWith("--")) ? [] : ["animals", "vehicles", "safety"])) {
  const f = path.join(__dirname, "results/pack-coverage", set + ".jsonl"); if (!fs.existsSync(f)) continue;
  const rows = fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(JSON.parse).sort((a, b) => a.id.localeCompare(b.id));
  const mid = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  for (const split of ["dev", "check"]) { const r = rows.filter((x) => x.split === split); if (r.length) console.log(`== ${set}/${split}: ${r.filter((x) => !x.bad).length}/${r.length} đạt, trung vị ${mid(r.map((x) => x.stats.ms.total))} ms, ${(r.reduce((n, x) => n + x.stats.usd, 0) / r.length).toFixed(5)} USD/câu`); }
  for (const x of rows) if (!bad || x.bad) console.log(`${x.bad ? "✗" : "·"} ${x.id} ${x.say} [${x.want}]${x.bad ? " ← " + x.bad : ""} {${x.stats.label}/${x.stats.via}}${x.stats.retried ? " lại" : ""}\n    ${x.kind === "script" ? [x.script.opener, ...x.script.segments, x.script.praise, x.script.hint].join(" | ") : x.reply ?? ""}${bad ? " " + JSON.stringify(x.notes) : ""}`);
}
