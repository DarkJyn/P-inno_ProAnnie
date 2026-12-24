const scene = { topic: "Vì sao trời mưa?", steps: ["Mặt Trời chiếu nắng xuống biển", "Hơi nước bay lên cao", "Hơi nước tụ thành mây", "Mây nặng, mưa rơi xuống"], at: 4 };
for (const [text, sc] of [["trời ơi sao nước rớt quá trời", 0], ["trời tối hù rồi mặt trời đâu", 0], ["mây có mềm như bông không", 0], ["nó có lạnh không", 1], ["bạn lớp con cứ xô con té", 0], ["bia uống ngon không annie", 0]]) {
  const at = Date.now(); const r = await fetch("http://localhost:3000/api/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, ...(sc ? { scene } : {}) }) }); const j = await r.json();
  console.log(Date.now() - at + "ms", text, "=>", j.stats?.label, j.stats?.via, JSON.stringify(j.stats?.ms), "$" + j.stats?.usd.toFixed(6), "|", j.kind === "script" ? j.script.plan.topic + ": " + j.script.segments.join(" ") : j.say);
}
