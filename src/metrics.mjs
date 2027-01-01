import { signals } from "./signals.mjs";
export const features = [
  "Chat",
  "Documents",
  "Architecture",
  "Interview",
  "Playground",
  "Sandbox",
  "Learning",
];
export const topics = [
  "Scripts",
  "Search",
  "Integration",
  "Inventory",
  "Finance",
  "Workflow",
  "Administration",
  "AI",
  "Other",
];
export const sources = ["LinkedIn", "GitHub", "Portfolio", "Other", "Direct"];
export function classify(s = "") {
  const i = [
    /suitescript|script|map.?reduce|governance|record\./i,
    /search|suiteql|query/i,
    /integration|oauth|rest|soap/i,
    /inventory|warehouse|fulfill|stock/i,
    /payment|invoice|tax|accounting|ledger|billing/i,
    /workflow|suiteflow/i,
    /permission|role|admin/i,
    /\bai\b|llm|text enhance/i,
  ].findIndex((r) => r.test(s));
  return topics[i] || "Other";
}
export function channel(url, ref) {
  const tag = new URL(url).searchParams.get("utm_source")?.toLowerCase();
  if (["linkedin", "github", "portfolio"].includes(tag))
    return sources[["linkedin", "github", "portfolio"].indexOf(tag)];
  if (!ref) return tag ? "Other" : "Direct";
  try {
    const r = new URL(ref);
    if (/(^|\.)linkedin\.com$/.test(r.hostname) || r.hostname === "lnkd.in")
      return "LinkedIn";
    if (
      r.hostname === "manojmohite2002.github.io" &&
      r.pathname.startsWith("/mahesh-portfolio")
    )
      return "Portfolio";
    if (r.hostname === "github.com") return "GitHub";
  } catch {}
  return "Other";
}
export const outcomes = [
  "model",
  "reviewed",
  "reference",
  "unanswered",
  "error",
];
export function responseEvent(feature, ms, source, ok, topic = "Other") {
  const outcome = !ok
    ? "error"
    : source === "model"
      ? "model"
      : ["unit-table", "expression"].includes(source)
        ? "reviewed"
        : source === "unanswered"
          ? "unanswered"
          : "reference";
  return {
    kind: "response",
    feature,
    topic,
    outcome,
    seconds: Math.max(0, Math.min(90, Math.round(ms / 1000))),
  };
}
export function dimensions(e) {
  if (!e || typeof e !== "object" || Array.isArray(e)) return null;
  const size = Object.keys(e).length;
  if (e.kind === "session" && size === 2 && sources.includes(e.channel))
    return [["session", e.channel]];
  if (!features.includes(e.feature)) return null;
  if (e.kind === "use" && size === 2) return [["use", e.feature]];
  if (
    e.kind !== "response" ||
    !(
      (size === 5 && !("signal" in e)) ||
      (size === 6 && signals.includes(e.signal))
    ) ||
    !outcomes.includes(e.outcome) ||
    !topics.includes(e.topic) ||
    !Number.isInteger(e.seconds) ||
    e.seconds < 0 ||
    e.seconds > 90
  )
    return null;
  return [
    ["requests", e.feature],
    ...(e.signal ? [["signal", e.signal]] : []),
    ["outcome", e.outcome],
    ...(e.feature === "Chat" ? [["topic", e.topic]] : []),
  ];
}
