import { lookup, sources } from "./library.mjs";
import { topics, guidance } from "./guide.mjs";
import { words, expand, findLessons, bestPassages } from "../src/search.mjs";
const docs = "https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/";
export const pages = [
  [
    /map.?reduce|summarize|getinputdata/i,
    "Map/Reduce stages",
    "bridgehead_4387802529",
  ],
  [/suiteql|n\/query/i, "SuiteQL", "section_156257770590"],
  [
    /user event|beforesubmit|aftersubmit|beforeload/i,
    "User event tutorial",
    "section_1510274245",
  ],
  [/governance|usage units/i, "Governance and limits", "chapter_N3350651"],
  [/restlet/i, "Deploying a RESTlet", "section_4618456517"],
  [/suitelet/i, "Suitelet scripts", "section_4387799600"],
  [/n\/llm|llm module/i, "N/llm module", "article_9123730083"],
  [/workflow|suiteflow/i, "Workflows", "article_163830032280"],
  [
    /saved search|n\/search/i,
    "Reporting with saved searches",
    "section_1533048850",
  ],
  [
    /suitescript|client script|script types|script error/i,
    "SuiteScript overview",
    "article_163726005075",
  ],
];
const allowed = new Set(
  [...pages, ...topics].map(([, , id]) => docs + id + ".html"),
);
for (const url of sources) allowed.add(url);
const specificity = [
  [/remaining.*(?:usage|units)|getRemainingUsage/i, "section_4296661153"],
  [/restart|duplicate email/i, "section_4540852756"],
  [/suiteql/i, "section_156257770590"],
  [/restlet/i, "section_4618456517"],
  [/n\/llm/i, "article_9123730083"],
  [/runSuiteQLPaged|suiteql.*pag|pag.*suiteql/i, "section_157960586441"],
  [/runSuiteQL\b|bound param|suiteql.*row/i, "section_157960542026"],
  [/suiteql.*(?:syntax|top|limit)/i, "section_156257790831"],
  [/saved search.*pag|search\.runPaged/i, "section_4486596158"],
  [/restlet.*auth|auth.*restlet/i, "section_N2971402"],
  [/restlet.*(?:method|entry point)/i, "bridgehead_4625646774"],
  [/generateText/i, "article_1014032554"],
  [/modelFamily/i, "article_1014101247"],
  [/summaryContext|summarize/i, "section_4472729410"],
  [/reduceContext\.values/i, "section_4472721828"],
  [/usage units|invocation|map.?reduce.*limit/i, "section_4480364878"],
  [
    /remaining.*usage|remaining.*units|getRemainingUsage/i,
    "section_4296661153",
  ],
  [/afterSubmit/i, "section_4407992281"],
  [/beforeSubmit/i, "section_4407992070"],
  [/journal entr|main line/i, "section_4459563851"],
];
function selectTopic(q, previous) {
  const current = expand(q);
  const follow =
    /\b(it|those|these|that|this|same|them|instead|above|previous|its|also)\b|^and\b|^what about|इसके|त्याचे|यात/i.test(
      q,
    );
  const direct = [...pages, ...topics].some(([re]) => re.test(current));
  const short = words(current).length < 4;
  const explicit =
    /\b(suiteql|restlet|suitelet|saved search|workflow|map.?reduce|n\/\w+|user event|bank reconciliation|order to cash|procure to pay)\b/i.test(
      current,
    );
  if (
    previous &&
    !explicit &&
    (follow ||
      (!direct &&
        short &&
        /^(why|how|what|show|give|can|is|are|explain|any|more|examples?)/i.test(
          q.trim(),
        )))
  )
    return current + " " + expand(previous);
  return current;
}
export function relevant(question, previous, catalog, notes) {
  const context = Array.isArray(previous)
    ? previous.reduce((prev, text) => selectTopic(text, prev), "")
    : previous;
  const topic = selectTopic(question, context);
  const raw = [...lookup(topic), ...guidance(topic)];
  const promote = (pattern) =>
    raw.sort(
      (a, b) => Number(pattern.test(b.title)) - Number(pattern.test(a.title)),
    );
  if (/\bPUT\b/.test(topic) || /upsert|http put|put request/i.test(topic))
    promote(/upsert/i);
  if (
    /workflow|suiteflow/i.test(topic) &&
    /initiat|release|status|start|instance/i.test(topic)
  )
    promote(/release status/i);
  if (/transform|convert.*(?:record|order|invoice)/i.test(topic))
    promote(/record\.transform/i);
  const guide = raw
    .filter((g, i) => raw.findIndex((x) => x.url === g.url) === i)
    .slice(0, 6);
  const generic = pages
    .filter(([re]) => re.test(topic))
    .map(([, title, id]) => ({ title, url: docs + id + ".html" }));
  const unique = new Map();
  for (const r of [...guide, ...generic])
    if (!unique.has(r.url)) unique.set(r.url, { title: r.title, url: r.url });
  const preferred = specificity
    .filter(([re]) => re.test(topic))
    .map(([, id]) => docs + id + ".html");
  function score(r) {
    const pos = preferred.indexOf(r.url);
    return pos < 0
      ? 0
      : [
            "section_156257770590",
            "section_4618456517",
            "article_9123730083",
          ].some((id) => r.url.endsWith(id + ".html"))
        ? 30
        : 100 - pos;
  }
  const official = [...unique.values()]
    .sort((a, b) => score(b) - score(a))
    .slice(0, 2);
  guide.sort((a, b) => score(b) - score(a));
  const pin = topic.match(/^week\s+(\d{1,2})\s*[-—:]/i);
  const pinned = pin && catalog.find((c) => Number(c.week) === Number(pin[1]));
  const hits = findLessons(topic, pinned ? [pinned] : catalog, notes, 2).filter(
    (x) => {
      if (!x.passages?.length) return false;
      if (pinned) return true;
      if (/suiteql/i.test(topic) && /pag(?:e|ing)/i.test(topic))
        return x.passages.some((t) => /pag(?:e|ing)/i.test(t));
      if (/approval/i.test(topic) && !x.passages.some((t) => /approv/i.test(t)))
        return false;
      return true;
    },
  );
  const lessons = hits.map((x) => ({
    title: x.title,
    preview: x.passages[0].slice(0, 160),
    url:
      "https://github.com/ManojMohite2002/NetSuite-Learning/blob/main/" +
      x.path,
  }));
  return {
    official,
    lessons,
    guide,
    topic,
    notes: hits
      .map((x) => x.title + " — " + x.passages.join(" ").slice(0, 680))
      .join("\n"),
  };
}
export async function passage(source, report = () => {}, topic = "") {
  if (!allowed.has(source.url)) return "";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const r = await fetch(source.url, {
      redirect: "manual",
      headers: { Accept: "text/html" },
      signal: controller.signal,
    });
    if (!r.ok) {
      report("HTTP " + r.status);
      return "";
    }
    if (!r.headers.get("content-type")?.includes("text/html")) return "";
    let text = "";
    const collect = {
      text(t) {
        if (text.length < 48000) text += t.text + (t.lastInTextNode ? " " : "");
      },
    };
    const page = new HTMLRewriter()
      .on("p", collect)
      .on("li", collect)
      .on("td", collect)
      .transform(r);
    const reader = page.body.getReader();
    try {
      while (text.length < 48000) {
        if ((await reader.read()).done) break;
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    if (
      text.length < 100 ||
      /access denied|request rejected|enable cookies/i.test(text)
    ) {
      report("no excerpt");
      return "";
    }
    const excerpt = bestPassages(text, topic);
    if (!excerpt) report("no relevant excerpt");
    return excerpt;
  } catch (e) {
    report(e.name === "AbortError" ? "timeout" : "unavailable");
    return "";
  } finally {
    clearTimeout(timer);
  }
}
