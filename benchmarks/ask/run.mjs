// Asks a local voice server the questions in questions.json and says how many it sorted correctly.
// node benchmarks/ask/run.mjs [ask|command]   ("command" is how a workout's mic reads them)
import { readFileSync, writeFileSync } from "node:fs";
const mode = process.argv[2] ?? "ask";
const url = process.env.API ?? "http://localhost:8796";
const all = JSON.parse(readFileSync(new URL("questions.json", import.meta.url)));
const rows = [];
async function one([said, about, exercise, muscle, period, kind]) {
  const form = new FormData();
  form.set("id", crypto.randomUUID());
  form.set("text", said);
  form.set("double_check", "off");
  if (mode === "ask") form.set("mode", "ask");
  const start = Date.now();
  const body = await fetch(`${url}/v1/commands`, { method: "POST", body: form }).then((r) => r.json()).catch((e) => ({ error: { code: String(e) } }));
  const c = body.asked ?? (body.control?.type === "ask" ? body.control : body.actions?.[0]?.type === "get_summary" ? { about: "summary", exercise: null, muscle: null, period: body.actions[0].period } : null);
  const when = c?.period?.days ? `days:${c.period.days}` : String(c?.period);
  const right = about === "none" ? !c : !!c && about.split("|").includes(c.about) && c.exercise === exercise && c.muscle === muscle && when === period;
  rows.push({ said, kind: kind ?? "first", right, ms: Date.now() - start, got: body.error?.code ?? (c ? `${c.about} ${c.exercise ?? c.muscle ?? "-"} ${when}` : (body.question ?? body.actions?.[0]?.type ?? "nothing")) });
}
// Two at a time: Sarvam limits how fast one key can ask.
const queue = [...all];
await Promise.all([0, 1].map(async () => { while (queue.length) await one(queue.shift()); }));
for (const r of rows) console.log(r.right ? "ok   " : "WRONG", r.said, "->", r.got, `${r.ms} ms`);
const fresh = rows.filter((r) => r.kind === "new");
console.log(`new questions: ${fresh.filter((r) => r.right).length} of ${fresh.length}`);
const times = rows.map((r) => r.ms).sort((a, b) => a - b);
console.log(`${mode}: ${rows.filter((r) => r.right).length} of ${rows.length} right, middle time ${times[times.length >> 1]} ms`);
writeFileSync(new URL(`results-${mode}.json`, import.meta.url), JSON.stringify({ date: new Date().toISOString().slice(0, 10), rows }, null, 1));
