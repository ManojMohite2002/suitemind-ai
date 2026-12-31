import fs from "node:fs";
import { streamText } from "../src/stream.mjs";
const cases = fs
  .readFileSync(new URL("./questions.txt", import.meta.url), "utf8")
  .trim()
  .split(/\r?\n/);
const dir = fs.mkdtempSync("./.audit-");
console.log("Responses in", dir);
for (const [i, line] of cases.entries()) {
  const n = i + 1,
    file = dir + "/" + n + ".json";
  if (fs.existsSync(file)) continue;
  const [original, key] = line.split("|"),
    code = n >= 91 && n <= 96;
  const q = code
    ? "Return only JavaScript for this task: " +
      original.replace(/^.*?expression (for |to )?/i, "")
    : "NetSuite: " + original + " Answer in 40 words or fewer.";
  const mode = code ? "Developer" : "Quick",
    lang = [97, 99].includes(n) ? "mr" : [98, 100].includes(n) ? "hi" : "en";
  const row = { n, q, key, lang, mode, date: new Date().toISOString() };
  const start = Date.now();
  try {
    const r = await fetch(
      "https://suitemind-ai.maheshmohite6520.workers.dev/api/chat",
      {
        method: "POST",
        headers: {
          origin: "https://manojmohite2002.github.io",
          "content-type": "application/json",
        },
        body: JSON.stringify({ q, mode, lang, history: [] }),
        signal: AbortSignal.timeout(60000),
      },
    );
    row.status = r.status;
    row.source = r.headers.get("x-answer-mode") || "model";
    row.version = r.headers.get("x-suitemind-revision");
    row.ai = r.headers.get("x-ai-status");
    row.refs = JSON.parse(
      decodeURIComponent(r.headers.get("x-reading") || "[]"),
    );
    row.a = await streamText(r, () => {});
  } catch (e) {
    row.error = e.message;
  }
  row.ms = Date.now() - start;
  fs.writeFileSync(file, JSON.stringify(row));
  console.log(n, row.source, row.status, row.ai);
  if (row.ai === "quota") break;
  if (n < 100)
    await new Promise((r) => setTimeout(r, Math.max(0, 10400 - row.ms)));
}
