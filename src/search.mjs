// Shared by the local learning library and the Worker. No external search service.
const aliases = [
  [/\b(?:suitetalk rest|rest record api)\b/i,"REST web services"],
  [/\b(?:externalid|eid:)\b/i,"external id"],
  [/\b(?:oauth2|oauth 2\.0)\s+m2m/i,"client credentials"],
  [/बैंक मिलान|बँक ताळमेळ/i,"bank reconciliation"],
  [/\bo2c\b|ऑर्डर टू कैश|ऑर्डर टू कॅश/i, "order to cash"],
  [/\bp2p\b|खरेदी प्रक्रिया|खरीद प्रक्रिया/i, "procure to pay"],
  [/\br2r\b/i, "record to report"],
  [/\b(?:ap|a\/p)\b/i, "accounts payable"],
  [/\b(?:ar|a\/r)\b/i, "accounts receivable"],
  [/\bgl\b/i, "general ledger"],
  [/\bpo\b|खरेदी ऑर्डर|खरीद आदेश/i, "purchase order"],
  [
    /\bso\b(?=\s+(?:record|line|number|id))|बिक्री आदेश|विक्री आदेश/i,
    "sales order",
  ],
  [/सेव्ड सर्च|जतन केलेला शोध|सहेजी गई खोज/i, "saved search"],
  [/बैंक|बँक/i, "bank"],
  [/मिलान|ताळमेळ/i, "reconciliation"],
  [/राजस्व|महसूल/i, "revenue"],
  [/कर गणना|कर मोजणी/i, "tax calculation"],
  [/वर्कफ़्लो|वर्कफ्लो/i, "workflow"],
  [/सूटस्क्रिप्ट/i, "SuiteScript"],
  [/खाता बही|सामान्य खातेवही/i, "general ledger"],
  [/\bmap[\s/-]*reduce\b/i, "map reduce"],
  [/\b(?:m\/r|mr script)\b/i, "map reduce"],
  [/runSuiteQLPaged/i, "SuiteQL paging"],
  [/query\.runSuiteQL\b/i, "SuiteQL"],
];
export function expand(q) {
  return [q, ...aliases.filter(([re]) => re.test(q)).map((x) => x[1])].join(
    " ",
  );
}
const stop = new Set(
  "a an and are as at about any be by can could did do does for from get give have help how i if in into is it its me my netsuite of on or please should show tell than that the their them then there these this those to under use using was we what when where which why with would you your explain example examples words simple detailed fix know about compare basic basics give show please describe tell process work page method".split(
    " ",
  ),
);
export function words(text) {
  return (
    text
      .replace(/([a-z])([A-Z][a-z])/g, "$1 $2")
      .toLowerCase()
      .match(/[a-z][a-z0-9]+/g) || []
  )
    .filter((x) => !stop.has(x))
    .map((x) => (x.length > 4 && !x.endsWith("ss") ? x.replace(/s$/, "") : x));
}
const cache = new WeakMap();
function build(notes) {
  const docs = [],
    byToken = new Map();
  let total = 0;
  for (const note of notes) {
    const title = new Set(words(note.title));
    for (const text of note.prose) {
      const other = text.match(/^week\s+(\d+)/i);
      if (other && Number(other[1]) !== Number(note.week)) continue;
      const body = words(text);
      if (!body.length) continue;
      const doc = { week: note.week, text, len: body.length, title };
      docs.push(doc);
      total += body.length;
      const freq = new Map();
      for (const term of body) freq.set(term, (freq.get(term) || 0) + 1);
      for (const term of title) if (!freq.has(term)) freq.set(term, 0);
      for (const [term, count] of freq) {
        if (!byToken.has(term)) byToken.set(term, []);
        byToken.get(term).push([doc, count]);
      }
    }
  }
  return { byToken, n: docs.length, avg: total / docs.length || 1 };
}
export function findLessons(q, catalog, notes, limit = 3) {
  const exact = q.trim().match(/^(?:week\s*)?(\d{1,2})$/i);
  if (exact) return catalog.filter((x) => +x.week === +exact[1]);
  if (!q.trim()) return catalog.slice(0, limit);
  if (!cache.has(notes)) cache.set(notes, build(notes));
  const { byToken, n, avg } = cache.get(notes);
  const terms = [...new Set(words(expand(q)))].slice(0, 40);
  const scores = new Map();
  for (const term of terms) {
    const postings = byToken.get(term) || [];
    const idf = Math.log(
      1 + (n - postings.length + 0.5) / (postings.length + 0.5),
    );
    for (const [doc, tf] of postings) {
      const entry = scores.get(doc) || { score: 0, hits: 0 };
      entry.score +=
        idf *
        ((tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * doc.len) / avg)) +
          (doc.title.has(term) ? 1.4 : 0));
      entry.hits++;
      scores.set(doc, entry);
    }
  }
  const grouped = new Map();
  for (const [doc, { score, hits }] of scores) {
    if (
      limit <= 3 &&
      terms.length > 1 &&
      hits < 2 &&
      ![...doc.title].some((t) => terms.includes(t))
    )
      continue;
    if (!grouped.has(doc.week)) grouped.set(doc.week, []);
    grouped
      .get(doc.week)
      .push({
        text: doc.text,
        score: score * (1 + hits / Math.max(terms.length, 1)),
      });
  }
  const matches = catalog
    .flatMap((l) => {
      const parts = (grouped.get(l.week) || []).sort(
        (a, b) => b.score - a.score,
      );
      const phrase = l.title.toLowerCase().includes(q.trim().toLowerCase());
      if (!parts.length && !phrase) return [];
      return [
        {
          ...l,
          score: (parts[0]?.score || 0) + (phrase ? 10 : 0),
          passages: parts.slice(0, 3).map((p) => p.text),
        },
      ];
    })
    .sort((a, b) => b.score - a.score);
  if (limit > 3) return matches.slice(0, limit);
  const anchor = q.match(
    /suiteql|suitelet|restlet|n\/llm|map.?reduce|suiteflow|suitescript/i,
  )?.[0];
  const anchored = anchor
    ? matches.filter((m) =>
        [m.title, ...m.passages]
          .join(" ")
          .toLowerCase()
          .includes(anchor.toLowerCase()),
      )
    : matches;
  return anchored
    .filter((m) => m.score >= anchored[0].score * 0.65)
    .slice(0, limit);
}
export function bestPassages(text, q) {
  const terms = new Set(words(expand(q)));
  const chunks =
    text
      .replace(/\s+/g, " ")
      .trim()
      .match(/.{1,390}(?:\s|$)/g) || [];
  const ranked = chunks.map((body, i) => ({
    body,
    i,
    score: [...new Set(words(body))].filter((x) => terms.has(x)).length,
  }));
  return ranked
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.body)
    .join(" … ")
    .trim();
}
