import cards from "./library.json" with { type: "json" };
import { words } from "../src/search.mjs";
import { review } from "./check.mjs";

const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\d]+/gu, " ")
    .trim();
const synonyms = (s) =>
  norm(s)
    .replace(/\ba r\b/g, "ar")
    .replace(/\ba p\b/g, "ap")
    .replace(/\brec /g, "record ")
    .replace(/\bnon transaction/g, "nontransaction")
    .replace(/\blimiting\b/g, "limit")
    .replace(/\bapplications?\b/g, "application")
    .replace(/\bvs\.?\b/g, "versus")
    .replace(/\b(?:a|an|the|my|our|this|your)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\bunits? of usage\b/g, "usage units");
const index = cards.map((card) => {
  const aliases = [card.title.replace(/\(.*/, ""), ...card.terms].map(synonyms);
  const tokens = new Set(words(card.terms.join(" ")));
  return { card, aliases, tokens };
});
const df = new Map();
for (const { tokens } of index)
  for (const w of tokens) df.set(w, (df.get(w) || 0) + 1);
const weight = (w) => Math.log(1 + index.length / (df.get(w) || 1));
export const sources = cards.map((c) => c.url);
const methods = /\b(record|search|query|rec|pageddata)\.(\w+)/gi;
const isCost = (q) => /governance|usage|units?\b|cost\b|budget/i.test(q);
function cost(c) {
  const u = c.units;
  if (u == null) return "";
  return Array.isArray(u)
    ? " Governance units per call: transaction " +
        u[0] +
        ", custom record " +
        u[1] +
        ", other standard record " +
        u[2] +
        "."
    : " Governance: " + u + " usage unit" + (u === 1 ? "" : "s") + " per call.";
}
export function lookup(q) {
  const s = " " + synonyms(q) + " ",
    query = new Set(words(s));
  const api = [...q.matchAll(methods)].map((m) => synonyms(m[0]));
  return index
    .map(({ card: c, aliases, tokens }) => {
      const exact = aliases
        .filter((a) => s.includes(" " + a + " "))
        .sort((a, b) => b.length - a.length)[0];
      const overlap = [...tokens].filter((w) => query.has(w));
      const score =
        (exact ? 15 + Math.min(15, exact.length) : 0) +
        overlap.reduce((n, w) => n + weight(w), 0) / Math.sqrt(tokens.size) +
        (api.includes(aliases[0]) ? 45 : 0) +
        (exact &&
        /[.(]/.test(c.title) &&
        (aliases[0] === exact || aliases[0].endsWith(" " + exact))
          ? 18
          : 0);
      const strong =
        !!exact ||
        (overlap.length >= 2 &&
          overlap.some((w) => df.get(w) <= 3) &&
          aliases.some(
            (a) =>
              words(a).filter((w) => query.has(w)).length >= 2 &&
              words(a).every((w) => query.has(w) || df.get(w) > 4),
          ));
      return { ...c, score, strong, text: c.text + cost(c) };
    })
    .filter((x) => x.strong)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}
export function unitAnswer(q, hits) {
  if (
    !isCost(q) ||
    /remaining|time limit|how many calls|total|multiple|batch|\d+\s+(?:calls|loads|records)/i.test(
      q,
    )
  )
    return "";
  const valid = hits.filter(
    (c) =>
      c.units != null &&
      c.terms.some((t) =>
        (" " + synonyms(q) + " ").includes(" " + synonyms(t) + " "),
      ),
  );
  return valid.map((c) => c.title + " —" + cost(c)).join("\n");
}
export const compactRequest = (q) =>
  q.length <= 250 &&
  /\bonly (?:java)?script\b|\bonly (?:js|code)\b/i.test(q) &&
  /\b(?:rec|record|runtime|search|current user)\b/i.test(q) &&
  !/\b(?:complete|full|suitelet|restlet|user event|scheduled|map.?reduce|client script|function|define|and then)\b/i.test(
    q,
  );

export const fragment = (q) =>
  /\b(expression|one[- ]liner|snippet|one line|single line|just the call|only the call|without a full script)\b/i.test(
    q,
  );
export function expression(q) {
  if (
    !fragment(q) ||
    q.length > 450 ||
    /\b(?:and then|delete|remove|password|credential)\b/i.test(q)
  )
    return "";
  let code = "";
  const field = q
    .match(
      /\b(memo|entity|trandate|subsidiary|department|location|class|quantity|rate|amount|item|description|cust(?:body|col|entity)_\w+)\b/i,
    )?.[0]
    .toLowerCase();
  const line = q
    .match(/\b(first|second|third|fourth|fifth|\d+(?:st|nd|rd|th))\b/i)?.[0]
    .toLowerCase();
  const row = line
    ? ["first", "second", "third", "fourth", "fifth"].includes(line)
      ? ["first", "second", "third", "fourth", "fifth"].indexOf(line)
      : parseInt(line) - 1
    : null;
  const list = /expense/i.test(q) ? "expense" : "item";
  const body = field && JSON.stringify(field);
  const id = q.replace(/\b2\.[01]\b/g, "").match(/\b\d{1,9}\b/)?.[0];
  const type = /sales\s*order/i.test(q)
    ? "SALES_ORDER"
    : /customer/i.test(q)
      ? "CUSTOMER"
      : /purchase\s*order/i.test(q)
        ? "PURCHASE_ORDER"
        : /invoice/i.test(q)
          ? "INVOICE"
          : "";
  if (
    /current user|current role|user.s role/i.test(q) &&
    /\bid\b|role/i.test(q)
  )
    code = "runtime.getCurrentUser()." + (/role/i.test(q) ? "role" : "id");
  else if (/\bload(?:ing)?\b/i.test(q) && type && id)
    code =
      "record.load({type: record.Type." +
      type +
      ", id: " +
      Number(id) +
      ", isDynamic: " +
      (/dynamic/i.test(q) && !/not dynamic/i.test(q)) +
      "})";
  else if (/count/i.test(q) && /lines|rows/i.test(q))
    code = 'rec.getLineCount({sublistId: "' + list + '"})';
  else if (/active customer|customer.*active/i.test(q) && /search/i.test(q))
    code =
      'search.create({type: search.Type.CUSTOMER, filters: [["isinactive","is","' +
      (/\binactive\b/i.test(q) ? "T" : "F") +
      '"]]})';
  else if (field && /\bset(?:ting)?\b/i.test(q) && !line) {
    const val = q
      .slice(q.search(/\bset(?:ting)?\b/i))
      .match(
        /\bmemo(?:\s+field)?\s+(?:to|as)\s+["']?([\p{L}\d _-]{1,50}?)(?=["'.!?,\n]|\s+on rec\b|$)/iu,
      );
    if (val && field === "memo")
      code =
        "rec.setValue({fieldId: " +
        body +
        ", value: " +
        JSON.stringify(val[1].trim()) +
        "})";
  } else if (field && row !== null && row >= 0 && !/set|update/i.test(q)) {
    const col = q
      .match(/\b(rate|quantity|amount|description|custcol_\w+)\b/i)?.[0]
      .toLowerCase();
    if (col)
      code =
        'rec.getSublistValue({sublistId: "' +
        list +
        '", fieldId: "' +
        col +
        '", line: ' +
        row +
        "})";
  } else if (
    field &&
    !/line|row|update|delete|search|sublist|text|set|change/i.test(q)
  )
    code = "rec.getValue({fieldId: " + body + "})";
  return code && !review(code, true).length ? code : "";
}
export { issues } from "./validation.mjs";
