import { css } from "./dash-style.mjs";
import { categories } from "../src/feedbackRules.mjs";
const states = ["open", "reviewing", "resolved", "closed"];
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const num = (n) => Number(n).toLocaleString("en-US");
const current = (x) => (x ? ' aria-current="page"' : "");
const tabs = (days) =>
  '<div class="tabs">' +
  [1, 7, 30, 90]
    .map(
      (d) =>
        '<a href="/?days=' +
        d +
        '"' +
        current(d === days) +
        ">" +
        (d === 1 ? "Today" : d + " days") +
        "</a>",
    )
    .join("") +
  "</div>";
function page(body, session, inbox = false) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>SuiteMind · ${inbox ? "Feedback" : "Overview"}</title><style>${css}</style><body>
<header><nav><div class="brand"><i>S</i> SuiteMind <span class="badge">ADMIN</span></div><a href="/"${current(!inbox)}>Overview</a><a href="/feedback"${current(inbox)}>Feedback</a><a href="/cdn-cgi/access/logout">Sign out</a></nav></header>
<main>${body}<footer class="row"><span>SuiteMind AI · Administrator</span><span>Session expires ${new Date(session.expires * 1000).toUTCString()}</span></footer></main></body></html>`;
}
const card = (label, value, hint) =>
  '<div class="card"><small>' +
  label +
  "</small><strong>" +
  value +
  "</strong><small>" +
  hint +
  "</small></div>";
const empty = '<p class="empty">No data for this period.</p>';
function bars(title, data) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, r) => s + r[1], 0);
  return (
    "<section><h2>" +
    title +
    "</h2>" +
    (total
      ? rows
          .map(
            ([name, n]) =>
              '<div class="bar"><div class="row"><span>' +
              esc(name) +
              "</span><b>" +
              num(n) +
              " · " +
              Math.round((100 * n) / total) +
              '%</b></div><div class="track"><div style="width:' +
              (100 * n) / total +
              '%"></div></div></div>',
          )
          .join("")
      : empty) +
    "</section>"
  );
}
async function rows(db, sql, ...args) {
  return (
    await db
      .prepare(sql)
      .bind(...args)
      .all()
  ).results;
}
async function budget(env) {
  try {
    const r = await env.PUBLIC_APP.fetch(
      "https://suitemind-ai.maheshmohite6520.workers.dev/api/status",
    );
    if (!r.ok) return null;
    const b = await r.json();
    return Number.isFinite(b.limit) && Number.isFinite(b.remaining) ? b : null;
  } catch {
    return null;
  }
}
export async function overview(env, session, days, now = Date.now()) {
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(now - (days - i - 1) * 86400000).toISOString().slice(0, 10),
  );
  const from = dates[0];
  const [activity, feedback, b] = await Promise.all([
    rows(
      env.ANALYTICS,
      "SELECT day,metric,label,total,seconds FROM daily_metrics WHERE day>=? ORDER BY day",
      from,
    ),
    rows(
      env.FEEDBACK,
      "SELECT rating,category,status,count(*) AS n FROM feedback WHERE created>=? GROUP BY rating,category,status",
      from,
    ),
    budget(env),
  ]);
  const group = (key) => {
    const g = Object.create(null);
    for (const row of activity)
      if (row.metric === key) g[row.label] = (g[row.label] || 0) + row.total;
    return g;
  };
  const total = (key) => Object.values(group(key)).reduce((a, n) => a + n, 0);
  const n = total("requests"),
    out = group("outcome"),
    duration = activity
      .filter((x) => x.metric === "outcome")
      .reduce((a, x) => a + x.seconds, 0);
  const count = (fn) => feedback.reduce((s, r) => s + (fn(r) ? r.n : 0), 0);
  const votes = count((r) => r.rating !== "none"),
    yes = count((r) => r.rating === "helpful");
  const daily = dates.map((d) =>
    activity.reduce(
      (s, x) => s + (x.day === d && x.metric === "requests" ? x.total : 0),
      0,
    ),
  );
  const peak = Math.max(...daily, 1);
  const pct = b?.limit
    ? Math.min(100, Math.max(0, (100 * b.remaining) / b.limit))
    : 0;
  return page(
    `<div class="row"><div><h1>Overview</h1><small class="sub">${from} — ${dates.at(-1)} · UTC</small></div>${tabs(days)}</div>
 <div class="cards">${card("Opted-in sessions", num(total("session")), "Browser tabs")}${card("AI requests", num(n), num(out.model || 0) + " generated replies")}${card("Average wait", n ? (duration / n).toFixed(1) + " s" : "—", "All recorded attempts")}${card("Helpful ratings", votes ? Math.round((100 * yes) / votes) + "%" : "—", num(yes) + " of " + num(votes) + " votes")}</div>
 <div class="grid"><section class="wide"><div class="row"><h2>Requests by day</h2><small>${num(out.error || 0)} errors · ${num((out.reference || 0) + (out.unanswered || 0))} fallbacks</small></div>
 ${n ? '<div class="chart">' + daily.map((v, i) => '<div title="' + dates[i] + " · " + v + '" style="height:' + (100 * v) / peak + '%"></div>').join("") + '</div><div class="row muted"><span>' + from + "</span><span>Peak · " + peak + "</span><span>" + dates.at(-1) + '</span></div><details class="sep"><summary>Daily counts</summary>' + dates.map((d, i) => '<div class="row"><span>' + d + "</span><b>" + daily[i] + "</b></div>").join("") + "</details>" : empty}</section>
 <section><div class="row"><h2>AI budget today</h2><span class="pill ${!b || b.reason ? "warning" : ""}">${!b ? "Unavailable" : b.reason ? "Paused · " + esc(b.reason) : "Available"}</span></div>
 ${b ? '<p class="sep"><b class="count">' + num(b.remaining) + "</b> / " + num(b.limit) + ' estimated units left</p><div class="track"><div style="width:' + pct + '%"></div></div><small class="sub">' + num(b.calls) + " model calls · Resets at midnight UTC</small>" : '<p class="empty">Budget status unavailable. Refresh to retry.</p>'}</section>
 <section><div class="row"><h2>Feedback received</h2><a href="/feedback">Open inbox →</a></div><p class="sep"><b class="count">${num(count(() => true))}</b> submissions</p><small>${num(count((r) => r.status === "open"))} open · ${num(count((r) => r.category === "Bug"))} bugs · ${num(count((r) => r.category === "Feature request"))} feature requests</small></section>
 ${bars("Chat topics", group("topic"))}${bars("Session sources", group("session"))}${bars("Requests by tool", group("requests"))}${bars("Response outcomes", out)}${bars("Local tool actions", group("use"))}
 <section><h2>About these numbers</h2><p class="muted sep">Usage covers opted-in tabs. Feedback is voluntary and counted separately. Ratings measure perceived helpfulness. Topic labels are estimates. The daily budget covers the whole service.</p><a class="action sep" href="/report.csv?days=${days}">Download usage CSV ↓</a></section></div>`,
    session,
  );
}
const options = (items, selected) =>
  items
    .map(
      (v) =>
        "<option" +
        (v === selected ? " selected" : "") +
        ">" +
        esc(v) +
        "</option>",
    )
    .join("");
const badge = (s) => '<span class="pill ' + esc(s) + '">' + esc(s) + "</span>";
async function inbox(db, session, p) {
  const status = states.includes(p.get("status")) ? p.get("status") : "All";
  const category = categories.includes(p.get("category"))
    ? p.get("category")
    : "All";
  const offset = Math.min(
    100000,
    Math.max(0, parseInt(p.get("offset"), 10) || 0),
  );
  const list = await rows(
    db,
    "SELECT id,created,feature,rating,category,status FROM feedback WHERE (?='All' OR status=?) AND (?='All' OR category=?) ORDER BY id DESC LIMIT 21 OFFSET ?",
    status,
    status,
    category,
    category,
    offset,
  );
  const link = (n, label) =>
    '<a href="/feedback?' +
    new URLSearchParams({ status, category, offset: n }) +
    '">' +
    label +
    "</a>";
  return page(
    `<h1>Feedback inbox</h1><small class="sub">All retained reports · UTC · Newest first</small>
 <form class="filters" action="/feedback"><label>Status<select name="status">${options(["All", ...states], status)}</select></label><label>Category<select name="category">${options(["All", ...categories], category)}</select></label><button>Apply filters</button><a href="/feedback">Reset</a></form>
 <section>${
   list.length
     ? list
         .slice(0, 20)
         .map(
           (r) =>
             '<a class="item" href="/feedback/' +
             r.id +
             '"><b>#' +
             r.id +
             "</b><span>" +
             esc(r.category) +
             "</span><span>" +
             esc(r.feature) +
             " · " +
             (r.rating === "none" ? "No vote" : esc(r.rating)) +
             "</span><small>" +
             esc(r.created) +
             "</small>" +
             badge(r.status) +
             "</a>",
         )
         .join("")
     : "No matching reports."
 }</section>
 <div class="row sep"><span>${offset ? link(Math.max(0, offset - 20), "← Previous") : ""}</span>${list.length > 20 ? link(offset + 20, "Next →") : ""}</div>`,
    session,
    true,
  );
}
export async function dashboard(req, env, session, headers) {
  const { pathname: path, searchParams: p, origin } = new URL(req.url);
  const days = [1, 7, 30, 90].includes(Number(p.get("days")))
    ? Number(p.get("days"))
    : 7;
  const error = (status, msg) => new Response(msg, { status, headers });
  const html = (body) =>
    new Response(body, {
      headers: { ...headers, "Content-Type": "text/html;charset=utf-8" },
    });
  const id = path.match(/^\/feedback\/([1-9]\d{0,11})$/)?.[1];
  try {
    if (req.method === "POST") {
      if (!id) return error(405, "Method not allowed");
      if (
        req.headers.get("origin") !== origin ||
        !["same-origin", null].includes(req.headers.get("sec-fetch-site"))
      )
        return error(403, "Same-origin form required");
      if (
        req.headers.get("content-type") !==
          "application/x-www-form-urlencoded" ||
        !(Number(req.headers.get("content-length")) <= 150) ||
        !req.headers.get("content-length")
      )
        return error(400, "Invalid form");
      const form = new URLSearchParams(await req.text());
      if (
        !states.includes(form.get("status")) ||
        !states.includes(form.get("previous")) ||
        Array.from(form).length !== 2
      )
        return error(400, "Invalid status");
      const result = await env.FEEDBACK.prepare(
        "UPDATE feedback SET status=?,updated=CURRENT_TIMESTAMP WHERE id=? AND status=?",
      )
        .bind(form.get("status"), id, form.get("previous"))
        .run();
      if (!result.meta.changes)
        return error(
          409,
          "Report changed or deleted. Reload the report before updating.",
        );
      return new Response(null, {
        status: 303,
        headers: { ...headers, Location: path },
      });
    }
    if (path === "/") return html(await overview(env, session, days));
    if (path === "/report.csv") {
      const data = await rows(
        env.ANALYTICS,
        "SELECT day,metric,label,total,seconds FROM daily_metrics WHERE day>=date('now',?) ORDER BY day,metric,label",
        "-" + (days - 1) + " days",
      );
      const field = (v) =>
        '"' +
        String(v)
          .replace(/^[=+@\-\t\r]/, "'$&")
          .replaceAll('"', '""') +
        '"';
      const csv = [
        "day,metric,label,total,seconds",
        ...data.map((r) =>
          [r.day, r.metric, r.label, r.total, r.seconds].map(field).join(","),
        ),
      ].join("\r\n");
      return new Response(csv, {
        headers: {
          ...headers,
          "Content-Type": "text/csv;charset=utf-8",
          "Content-Disposition": 'attachment; filename="suitemind-usage.csv"',
        },
      });
    }
    if (path === "/feedback")
      return html(await inbox(env.FEEDBACK, session, p));
    if (!id) return error(404, "Not found");
    const r = await env.FEEDBACK.prepare(
      "SELECT created,updated,feature,rating,category,status,comment,question,answer FROM feedback WHERE id=?",
    )
      .bind(id)
      .first();
    if (!r) return error(404, "Report not found");
    return html(
      page(
        `<a href="/feedback">← Feedback inbox</a><h1 class="sep">#${id} · ${esc(r.category)}</h1><small>${esc(r.feature)} · ${esc(r.rating)} · Submitted ${esc(r.created)} UTC</small>
 <section class="sep"><h2>Comment</h2><div class="copy">${esc(r.comment || "No comment supplied.")}</div>
 ${r.question ? '<h2>Shared question</h2><div class="copy">' + esc(r.question) + '</div><h2>Shared answer</h2><div class="copy">' + esc(r.answer) + "</div>" : "<small>No excerpts attached.</small>"}</section>
 <section class="sep"><div class="row"><h2>Resolution</h2>${badge(r.status)}</div><form class="filters" method="post" action="/feedback/${id}"><input type="hidden" name="previous" value="${esc(r.status)}"><label>Status<select name="status">${options(states, r.status)}</select></label><button>Save status</button></form><small>Updated ${esc(r.updated)} UTC · Status is visible to the receipt holder.</small></section>`,
        session,
        true,
      ),
    );
  } catch {
    return error(503, "Dashboard data unavailable. Please retry.");
  }
}
