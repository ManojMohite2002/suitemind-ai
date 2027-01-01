import { words, expand } from "./search.mjs";
const tokens = (s) =>
  new Set([...words(expand(s)), ...(s.match(/[\u0900-\u097f]{2,}/g) || [])]);
const overlap = (a, b) => [...a].filter((t) => b.has(t)).length;
export function contextFor(turns, question, pinned, enabled = true) {
  if (!enabled) return [];
  const wanted = tokens(question);
  const pool = turns
    .map((t, index) => ({ ...t, index }))
    .filter((t) => !t.error && t.a && t.sourceMode !== "unanswered");
  const recent = pool.at(-1);
  return pool
    .map((t) => {
      const key = tokens(t.q);
      return {
        ...t,
        rank:
          (t.index === pinned ? 1e5 : 0) +
          (t === recent ? 1000 : 0) +
          10 * overlap(wanted, key) +
          overlap(wanted, tokens(t.a.slice(0, 800))) +
          t.index / (1 + turns.length),
      };
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 3)
    .sort((a, b) => a.index - b.index)
    .map((t) => ({ q: t.q.slice(0, 500), a: t.a.slice(0, 850) }));
}
export const routes = {
  documents: "Document desk",
  architecture: "Architecture",
  interview: "Interview coach",
  insights: "My activity",
  sandbox: "Sandbox",
};
export const pageKey = () => {
  const key = location.hash.slice(2);
  return Object.hasOwn(routes, key) ? key : "";
};
export function passages(pages) {
  return pages.flatMap((page, i) => {
    const text = page.replace(/\s+/g, " ").trim(),
      chunks = [];
    for (let start = 0; start < text.length; start += 550) {
      const body = text.slice(start, start + 650);
      chunks.push({ page: i + 1, text: body, keys: tokens(body) });
      if (start + 650 >= text.length) break;
    }
    return chunks;
  });
}
export function evidence(chunks, query) {
  const keys = tokens(query);
  if (!keys.size) return chunks.slice(0, 3);
  const score = new Map(
    [...keys].map((k) => [
      k,
      1 +
        Math.log(
          (1 + chunks.length) /
            (1 + chunks.filter((x) => x.keys.has(k)).length),
        ),
    ]),
  );
  return chunks
    .map((x) => ({
      ...x,
      rank: [...keys].reduce(
        (n, w) => n + (x.keys.has(w) ? score.get(w) : 0),
        0,
      ),
    }))
    .filter((x) => x.rank > 0)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 3);
}
export function blueprint(text) {
  const system =
    text.match(
      /\b(shopify|salesforce|stripe|woocommerce|magento|hubspot|wms|amazon|bigcommerce|sap|zendesk|crm|sftp)\b/i,
    )?.[0] || "External app";
  const outbound =
    /from netsuite|netsuite (?:to|→|->)|export (?:from )?netsuite/i.test(text);
  const batch = /nightly|csv|bulk|batch|daily|sftp/i.test(text);
  const type = /invoice/i.test(text)
    ? "Invoice"
    : /payment/i.test(text)
      ? "Payment"
      : /fulfill|shipment/i.test(text)
        ? "Item fulfillment"
        : /purchase order/i.test(text)
          ? "Purchase order"
          : /order/i.test(text)
            ? "Sales order"
            : /inventory|stock/i.test(text)
              ? "Inventory"
              : /customer|contact/i.test(text)
                ? "Customer"
                : "Record";
  return {
    from: outbound ? "NetSuite" : system,
    to: outbound ? system : "NetSuite",
    type,
    batch,
  };
}
export function steps({ from, to, type, batch }) {
  return [
    [
      from,
      batch ? "Scheduled export" : "Change event",
      "Identify the " +
        type.toLowerCase() +
        " and capture its source ID, timestamp and version.",
    ],
    [
      batch ? "Staging" : "Event queue",
      batch ? "Validate each row" : "Verify sender",
      "Reject invalid data, store a unique operation key and acknowledge only after durable capture.",
    ],
    [
      "Mapping",
      type,
      "Resolve " +
        (type === "Sales order"
          ? "customer, SKU, currency and quantities"
          : type === "Inventory"
            ? "location, unit and item references"
            : type === "Invoice"
              ? "customer, tax and line references"
              : "required fields, identifiers and ownership") +
        ". Validate with sample data.",
    ],
    [
      to,
      to === "NetSuite" ? "SuiteTalk REST" : "Target API",
      "Authenticate with a restricted integration role. Verify the operation is supported and persist the returned ID.",
    ],
    [
      "Reconcile",
      "Source ↔ target",
      "Compare totals, status and keys. Retry transient failures with backoff. Quarantine mismatches for review.",
    ],
  ];
}
export function reviewWords(answer, criteria) {
  const clean = answer.toLowerCase();
  return criteria.map(([label, pattern]) => ({
    label,
    hit: pattern.test(clean),
  }));
}
export const questions = [
  [
    "Fundamentals",
    "What is the difference between a sales order and an invoice?",
    "A sales order records a commitment without posting. An invoice records the amount owed by the customer.",
    [
      ["Sales order commitment", /commit|promise|order/],
      ["Posting difference", /non.?post|not post|ledger/],
      ["Customer receivable", /receiv|owes|owed|due/],
    ],
    "14",
  ],
  [
    "Fundamentals",
    "How would you report the largest invoice per customer?",
    "Group the transactions by customer and apply Maximum to the amount. Exclude duplicate detail rows.",
    [
      ["Grouping", /group/],
      ["Largest value", /max/],
      ["Avoid duplicate lines", /main line|duplicate|header/],
    ],
    "27",
  ],
  [
    "Fundamentals",
    "How would you investigate an unexplained field change?",
    "Inspect System Notes, compare the old and new values, and identify who made the change and in which context.",
    [
      ["Audit history", /system notes/],
      ["Change details", /old|new value/],
      ["Actor or channel", /user|who|context/],
    ],
    "01",
  ],
  [
    "Developer",
    "Where would you reject a blank required field before a record is saved?",
    "In a beforeSubmit user event inspect newRecord, validate the field and throw an N/error error. Test creates, edits and inline edits.",
    [
      ["Entry point", /beforesubmit/],
      ["Prevent save", /throw|n\/error/],
      ["Test contexts", /edit|create|xedit/],
    ],
    "09",
  ],
  [
    "Developer",
    "How would you avoid missing rows while paging a saved search?",
    "Provide a unique deterministic sort with a tie breaker. Use runPaged and fetch by index. Reconcile if data changes during traversal.",
    [
      ["Ordering", /sort|order/],
      ["Unique tie breaker", /unique|internal id|tie.?break/],
      ["Paging", /runpaged|fetch/],
    ],
    "28",
  ],
  [
    "Developer",
    "How would you move a slow scheduled import to Map/Reduce?",
    "Use getInputData to stage keys, process each key in map or reduce, make writes idempotent and review errors in summarize.",
    [
      ["Input stage", /getinputdata/],
      ["Safe restart", /idempoten|restart|duplicate/],
      ["Failure reporting", /summarize|summary/],
    ],
    "09",
  ],
  [
    "Advanced",
    "An order POST timed out. How do you prevent a second order?",
    "Store a stable operation key before sending. Reconcile the target payload and status before retrying transient failures with backoff.",
    [
      ["Stable key", /external id|idempoten|stable key/],
      ["Reconciliation", /reconcil|payload|compare/],
      ["Bounded retries", /backoff|bounded|limit.*retr/],
    ],
    "11",
  ],
  [
    "Advanced",
    "How do you limit risk when AI extracts vendor bill data?",
    "Use synthetic tests, measure extraction errors, validate totals and require approval for exceptions before posting.",
    [
      ["Test design", /test|evaluat|sample/],
      ["Reconcile", /total|match|validat/],
      ["Review gate", /approv|human|review/],
    ],
    "34",
  ],
  [
    "Advanced",
    "A RESTlet works for an administrator only. What would you inspect?",
    "Check authentication and role mapping, deployment audience and status, then record permissions and subsidiary restrictions under the affected role.",
    [
      ["Authentication", /auth|token|mapping/],
      ["Deployment", /audience|deployment/],
      ["Record access", /permission|subsidiar/],
    ],
    "09",
  ],
];
export function readStats() {
  try {
    return JSON.parse(sessionStorage.getItem("sm.activity") || "[]")
      .filter((x) => x && Number.isFinite(x.ms))
      .slice(-250);
  } catch {
    return [];
  }
}
import { track } from "./analytics.mjs";
import { responseEvent } from "./metrics.mjs";
export function recordActivity(
  type,
  ms,
  source,
  ok = true,
  topic = "Other",
  signal,
) {
  const e = responseEvent(type, ms, source, ok, topic);
  if (signal) e.signal = signal;
  track(e);
  try {
    sessionStorage.setItem(
      "sm.activity",
      JSON.stringify(
        [...readStats(), { type, ms: Math.round(ms), source, ok }].slice(-250),
      ),
    );
  } catch {}
}
export function summarize(events) {
  const times = events
    .filter((e) => e.ok)
    .map((e) => e.ms)
    .sort((a, b) => a - b);
  return {
    total: events.length,
    success: times.length,
    median: times.length
      ? (times[(times.length - 1) >> 1] / 1000).toFixed(1)
      : "—",
    model: events.filter((x) => x.source === "model" && x.ok).length,
  };
}
export function download(name, text, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
