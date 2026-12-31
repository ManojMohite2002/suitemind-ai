import { streamText } from "../src/stream.mjs";
import { coverage } from "../server/quality.mjs";

const origin = "https://manojmohite2002.github.io";
const endpoint = "https://suitemind-ai.maheshmohite6520.workers.dev/api/chat";
for (const [q, pattern, source] of [
  ["List the Map/Reduce stages in order.", /shuffle/i, "4387802529"],
  [
    "My order timed out. A retry returns duplicate external ID. What should I do?",
    /compar|reconcil|verif/i,
    "0807093604",
  ],
  [
    "My SuiteFlow never starts on new purchase orders. What should I check?",
    /context/i,
    "N2730601",
  ],
  [
    "Explain order to cash with advanced shipping on a credit sale.",
    /payment/i,
    "N1224089",
  ],
  [
    "Compare an inventory transfer with a transfer order.",
    /receipt|receiv/i,
    "N2308766",
  ],
]) {
  try {
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ q, lang: "en", mode: "Detailed" }),
      signal: AbortSignal.timeout(65000),
    });
    if (!r.ok || r.headers.get("Access-Control-Allow-Origin") !== origin)
      throw Error("HTTP/CORS " + r.status);
    const refs = JSON.parse(
      decodeURIComponent(r.headers.get("X-Reading") || "[]"),
    );
    const answer = await streamText(r, () => {});
    const ok =
      r.headers.get("X-SuiteMind-Revision") === "workspace-1" &&
      !r.headers.get("X-Answer-Mode") &&
      pattern.test(answer) &&
      !answer.includes("Check before relying") &&
      coverage(q).every(([, re]) => re.test(answer)) &&
      refs.some((x) => x.url.endsWith(source + ".html"));
    console.log(ok ? "PASS" : "CHECK", q, refs[0]?.kind, answer.length);
    if (process.argv.includes("--show")) console.log(answer);
    if (!ok) {
      console.error("Review", {
        revision: r.headers.get("X-SuiteMind-Revision"),
        pattern: pattern.test(answer),
        warned: answer.includes("Check before relying"),
        missing: coverage(q)
          .filter(([, re]) => !re.test(answer))
          .map((x) => x[2]),
        sources: refs.map((x) => x.url),
      });
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(q, e.message);
    process.exitCode = 1;
  }
}
