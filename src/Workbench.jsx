import { signalFor } from "./signals.mjs";
import { track } from "./analytics.mjs";
import { Rate } from "./Feedback.jsx";
import { authorize } from "./Privacy.jsx";
import { Capacity, limited, counted } from "./Capacity.jsx";
import React, { useEffect, useState as state, useMemo, useRef } from "react";
import {
  Files,
  Workflow,
  Target,
  ChartNoAxesCombined,
  Plug,
  ArrowUpRight,
  Download,
  ArrowLeft,
  Send,
  RefreshCw,
  CheckCircle2,
  BookOpen,
  Trash2,
} from "lucide-react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import {
  routes,
  passages,
  evidence,
  blueprint,
  steps,
  questions,
  reviewWords,
  download,
  recordActivity,
  readStats,
  summarize,
} from "./desk.mjs";
import { streamText } from "./stream.mjs";
import lessons from "./lessons.json";
import { readDocument } from "./document.mjs";

const icons = [Files, Workflow, Target, ChartNoAxesCombined, Plug];
function Assist({ q, lang, action, excerpts, kind }) {
  const [response, set] = state(null),
    [loading, start] = state(false);
  const current = useRef();
  useEffect(() => {
    set(null);
    start(false);
    return () => current.current?.abort();
  }, [q, excerpts]);
  async function send() {
    if (!(await authorize(kind, q, excerpts))) return;
    const controller = new AbortController();
    current.current = controller;
    const begin = performance.now(),
      timer = setTimeout(() => controller.abort(), 65000);
    set(null);
    start(true);
    let responseInfo;
    try {
      const r = await fetch(
        import.meta.env.BASE_URL === "/suitemind-ai/"
          ? "https://suitemind-ai.maheshmohite6520.workers.dev/api/chat"
          : "/api/chat",
        {
          method: "POST",
          signal: controller.signal,
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            q,
            lang,
            mode: "Detailed",
            history: [],
            referenceOnly: limited(),
            excerpts,
          }),
        },
      );
      responseInfo = r;
      counted(r);
      if (!r.ok)
        throw Error(
          {
            422: "Remove sensitive information from the request.",
            429: "Rate limit reached. Try again in a minute.",
            503: ["quota", "budget", "session"].includes(
              r.headers.get("X-AI-Status"),
            )
              ? "AI allowance reached. Local tools remain available. Reset at 00:00 UTC."
              : "AI unavailable. Local tools are still available.",
          }[r.status] || "Could not complete the request. Try again.",
        );
      const a = await streamText(r, () => {});
      if (current.current === controller) set({ a });
      recordActivity(
        kind,
        performance.now() - begin,
        r.headers.get("X-Answer-Mode") || "model",
        true,
        "Other",
        signalFor(r, a),
      );
    } catch (e) {
      if (current.current === controller)
        set({
          error: controller.signal.aborted
            ? "Request stopped or timed out."
            : e.message,
        });
      recordActivity(
        kind,
        performance.now() - begin,
        "error",
        false,
        "Other",
        signalFor(responseInfo, "", true, controller.signal.aborted),
      );
    } finally {
      clearTimeout(timer);
      if (current.current === controller) start(false);
    }
  }
  return (
    <div className="assistantBox">
      <Capacity />
      <button
        className="solid"
        disabled={!q || q.length > 3000}
        onClick={loading ? () => current.current.abort() : send}
      >
        <Send />
        {loading ? "Stop request" : action}
      </button>
      <small>
        {excerpts
          ? "Only the question and previewed passages go to Cloudflare."
          : "This sends the text above to Cloudflare."}{" "}
        Remove confidential data first.
      </small>
      {response?.error && <p role="alert">{response.error}</p>}
      {response?.a && (
        <div className="reply">
          <Markdown
            skipHtml
            remarkPlugins={[gfm]}
            components={{
              img: () => null,
              a: ({ children }) => <span>{children}</span>,
            }}
          >
            {response.a}
          </Markdown>
          <Rate feature={kind} />
        </div>
      )}
    </div>
  );
}
function Documents({ lang }) {
  const [doc, save] = state(null),
    [q, ask] = state(""),
    [status, tell] = state(""),
    [loading, start] = state(false);
  const input = useRef();
  const matches = useMemo(() => evidence(doc?.chunks || [], q), [q, doc]);
  const preview = matches
    .map((m) => "[" + doc.unit + " " + m.page + "] " + m.text)
    .join("\n\n");
  async function open(file) {
    if (!file) return;
    save(null);
    tell("");
    ask("");
    start(true);
    try {
      const { pages, unit } = await readDocument(file);
      const chunks = passages(pages);
      if (!chunks.length)
        throw Error(
          "No selectable text found. Try a text-based PDF or TXT file.",
        );
      track({ kind: "use", feature: "Documents" });
      save({ name: file.name, count: pages.length, unit, chunks });
    } catch (e) {
      tell(e.message);
    } finally {
      start(false);
    }
  }
  return (
    <>
      <p>
        Search a specification, review a script or find a requirement. Text
        stays in this tab until you choose to ask AI. Leaving this tool clears
        the file.
      </p>
      <div className="deskCard">
        <input
          ref={input}
          hidden
          type="file"
          accept=".pdf,.txt,.md,.csv,.js,.json"
          onChange={(e) => {
            open(e.target.files[0]);
            e.target.value = "";
          }}
        />
        <div className="deskRow">
          <Files />
          <b>{doc?.name || "Choose a local document"}</b>
          <button
            disabled={loading}
            className="soft"
            onClick={() => input.current.click()}
          >
            {loading ? "Reading…" : doc ? "Replace" : "Browse files"}
          </button>
          {doc && (
            <button
              onClick={() => {
                save(null);
                ask("");
              }}
            >
              Clear
            </button>
          )}
        </div>
        <small>
          PDF with selectable text, TXT, MD, CSV, JSON or JS · 5 MB · 80 pages ·
          250,000 characters
        </small>
        {status && <p role="alert">{status}</p>}
        {doc && (
          <>
            <label>
              Ask about this document
              <input
                maxLength={480}
                value={q}
                onChange={(e) => ask(e.target.value)}
                placeholder="Which fields are mandatory?"
              />
            </label>
            <h3>
              {q ? "Relevant passages" : "Preview"} · {matches.length}
            </h3>
            {matches.map((m, i) => (
              <div className="excerptBox" key={i}>
                <small>
                  {doc.unit} {m.page} of {doc.count}
                </small>
                <p>{m.text}</p>
              </div>
            ))}
            {!matches.length ? (
              <p>No text matched. Try terms used in the document.</p>
            ) : (
              <Assist
                kind="Documents"
                action="Ask AI about these passages"
                lang={lang}
                q={q.trim()}
                excerpts={preview}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}
function Architecture({ lang }) {
  const [text, write] = state(
      "Sync Shopify orders to NetSuite when a checkout is paid.",
    ),
    [data, update] = state(() => blueprint(text));
  const diagram = useRef(),
    flow = steps(data);
  const spec = flow
    .map(([a, b, c], i) => i + 1 + ". " + a + " — " + b + "\n" + c)
    .join("\n\n");
  return (
    <>
      <p>
        Draft an integration flow from a requirement. The local planner
        recognizes common systems, transaction types and batch imports. Edit its
        assumptions before review.
      </p>
      <div className="deskCard">
        <label>
          Requirement
          <textarea
            maxLength={650}
            value={text}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <button
          className="solid"
          disabled={!text.trim()}
          onClick={() => {
            track({ kind: "use", feature: "Architecture" });
            update(blueprint(text));
          }}
        >
          <Workflow />
          Generate diagram
        </button>
        <div className="fields">
          {[
            ["from", "Source"],
            ["to", "Destination"],
            ["type", "Record"],
          ].map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                maxLength={24}
                value={data[k]}
                onChange={(e) => update({ ...data, [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Delivery
            <select
              value={data.batch ? "batch" : "event"}
              onChange={(e) =>
                update({ ...data, batch: e.target.value === "batch" })
              }
            >
              <option value="batch">Batch</option>
              <option value="event">Event</option>
            </select>
          </label>
        </div>
        <svg
          className="diagram"
          xmlns="http://www.w3.org/2000/svg"
          ref={diagram}
          viewBox="0 0 600 476"
          role="img"
          aria-label={flow.map((x) => x[0]).join(" to ")}
        >
          <rect width="600" height="476" rx="20" fill="#143e34" />
          <g fill="#fff" fontFamily="Arial,sans-serif">
            <text x="28" y="36" fontSize="14" letterSpacing="2">
              INTEGRATION FLOW
            </text>
            {flow.map(([title, sub], i) => (
              <g key={i} transform={"translate(30 " + (56 + i * 83) + ")"}>
                {i > 0 && (
                  <path
                    d="M117 -24V-3m-5 -6 5 6 5 -6"
                    fill="none"
                    stroke="#abe3cb"
                    strokeWidth="2"
                  />
                )}
                <rect
                  width="242"
                  height="60"
                  rx="10"
                  fill={i === 4 ? "#b9efce" : "#f4f6e9"}
                />
                <text
                  x="15"
                  y="24"
                  fontSize="16"
                  fontWeight="bold"
                  fill="#143e34"
                >
                  {title || "Choose system"}
                </text>
                <text x="15" y="45" fontSize="14" fill="#375a50">
                  {sub}
                </text>
              </g>
            ))}
            <path
              d="M272 169H418V244m-5 -6 5 6 5 -6M272 335H325V273H350"
              stroke="#ffcc87"
              fill="none"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <text x="321" y="148" fontSize="15" fill="#ffcc87">
              Rejected or uncertain
            </text>
            <rect
              x="350"
              y="246"
              width="218"
              height="70"
              rx="11"
              fill="#ffe2b6"
            />
            <text x="365" y="274" fill="#603714" fontSize="16">
              Review queue
            </text>
            <text x="365" y="296" fill="#603714" fontSize="14">
              Reconcile before retry
            </text>
            <text x="350" y="399" fontSize="15">
              Design only
            </text>
            <text x="350" y="422" fontSize="14">
              No live data exchange
            </text>
          </g>
        </svg>
        <div className="deskRow">
          <button
            className="soft"
            onClick={() =>
              download(
                "integration.svg",
                new XMLSerializer().serializeToString(diagram.current),
                "image/svg+xml",
              )
            }
          >
            <Download />
            SVG
          </button>
          <button
            onClick={() => download("integration.md", text + "\n\n" + spec)}
          >
            Export plan
          </button>
        </div>
        {flow.map(([name, , detail], i) => (
          <p key={i}>
            <b>
              {i + 1}. {name}
            </b>{" "}
            · {detail}
          </p>
        ))}
        <Assist
          lang={lang}
          kind="Architecture"
          action="Review design with AI"
          q={
            "Review this proposed NetSuite integration. Identify missing mappings, API choices, error handling and sandbox tests.\n" +
            text +
            "\n" +
            spec
          }
        />
      </div>
    </>
  );
}
function Coach({ lang, progress }) {
  const [level, pick] = state(
      progress.done.length > 15
        ? "Advanced"
        : progress.done.length > 4
          ? "Developer"
          : "Fundamentals",
    ),
    [idx, next] = state(0),
    [draft, type] = state(""),
    [answer, grade] = state(""),
    [scores, score] = state([]);
  const items = questions.filter((x) => x[0] === level);
  const [, question, model, criteria, week] = items[idx];
  const marks = reviewWords(answer, criteria),
    total = marks.filter((m) => m.hit).length;
  const lesson = lessons.find((x) => x.week === week);
  const reset = () => {
    grade("");
    type("");
  };
  return (
    <>
      <p>
        Practice three questions at your level. Local feedback checks concepts
        by keyword. Ask AI for a deeper critique of your reasoning.
      </p>
      <div className="deskCard">
        <label>
          Practice level
          <select
            value={level}
            onChange={(e) => {
              pick(e.target.value);
              reset();
              next(0);
              score([]);
            }}
          >
            {["Fundamentals", "Developer", "Advanced"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <small>
          QUESTION {idx + 1} / {items.length}
        </small>
        <h2>{question}</h2>
        <label>
          Your answer
          <textarea
            rows="5"
            maxLength={1500}
            disabled={!!answer}
            value={draft}
            onChange={(e) => type(e.target.value)}
            placeholder="Outline your approach with an example…"
          />
        </label>
        {!answer ? (
          <button
            className="solid"
            disabled={!draft.trim()}
            onClick={() => {
              track({ kind: "use", feature: "Interview" });
              grade(draft);
              score([
                ...scores,
                reviewWords(draft, criteria).filter((m) => m.hit).length,
              ]);
            }}
          >
            Review answer
          </button>
        ) : (
          <>
            <h3>
              Concepts mentioned · {total} / {marks.length}
            </h3>
            {marks.map((m) => (
              <p key={m.label}>
                {m.hit ? "✓ Mentioned" : "○ Revisit"} · {m.label}
              </p>
            ))}
            <div className="excerptBox">
              <small>SAMPLE ANSWER</small>
              <p>{model}</p>
            </div>
            <a
              className="reading"
              href={
                "https://github.com/ManojMohite2002/NetSuite-Learning/blob/main/" +
                lesson.path
              }
              target="_blank"
              rel="noreferrer"
            >
              <BookOpen />
              Review {lesson.title} <ArrowUpRight />
            </a>
            <Assist
              lang={lang}
              kind="Interview"
              action="Get AI feedback"
              q={
                "Assess this NetSuite interview response at " +
                level +
                " level. Point out one strength, errors, improvements and a follow-up question. Question: " +
                question +
                "\nAnswer to assess: " +
                answer
              }
            />
            {idx === items.length - 1 && (
              <h3>
                Round complete · {scores.reduce((n, v) => n + v, 0)} of{" "}
                {3 * items.length} concepts mentioned
              </h3>
            )}
            <button
              className="solid"
              onClick={() => {
                reset();
                next((idx + 1) % items.length);
                if (idx === items.length - 1) score([]);
              }}
            >
              {idx === items.length - 1 ? "Practice again" : "Next question"}
            </button>
          </>
        )}
      </div>
    </>
  );
}
function Activity({ progress }) {
  const [events, refresh] = state(readStats),
    summary = summarize(events);
  const remaining = lessons
    .filter((x) => !progress.done.includes(x.week))
    .sort(
      (a, b) =>
        Number(progress.stars.includes(b.week)) -
        Number(progress.stars.includes(a.week)),
    );
  return (
    <>
      <p>
        Last 250 requests in this browser tab. Only timing, tool, delivery type
        and completion status are recorded. Completed responses include
        reference mode.
      </p>
      <div className="facts">
        {[
          [summary.total, "Requests"],
          [summary.success, "Completed"],
          [summary.model, "AI responses"],
          [summary.median, "Median seconds"],
        ].map(([v, l]) => (
          <div key={l}>
            <b>{v}</b>
            <small>{l}</small>
          </div>
        ))}
      </div>
      <div className="deskCard">
        <div className="deskRow">
          <h2>Tool usage</h2>
          <button title="Refresh activity" onClick={() => refresh(readStats())}>
            <RefreshCw />
          </button>
        </div>
        {!events.length && (
          <p>Ask a question or use an AI review to see activity here.</p>
        )}
        {[...new Set(events.map((x) => x.type))].map((type) => {
          const n = events.filter((x) => x.type === type).length;
          return (
            <div className="meter" key={type}>
              {type}
              <progress max={events.length} value={n} />
              {n}
            </div>
          );
        })}
        {!!events.length && (
          <>
            <p>
              {summary.total - summary.success} requests stopped or failed.
              Response quality is not measured here.
            </p>
            <button
              className="soft"
              onClick={() => {
                try {
                  sessionStorage.removeItem("sm.activity");
                } catch {}
                refresh([]);
              }}
            >
              <Trash2 />
              Clear activity
            </button>
          </>
        )}
      </div>
      <div className="deskCard">
        <h2>Learning progress</h2>
        <p>
          {progress.done.length} / 35 lessons · {progress.quiz.length} / 6
          checks passed
        </p>
        {remaining[0] && <p>Up next · {remaining[0].title}</p>}
        <a className="reading" href="#/learn">
          Continue learning <ArrowUpRight />
        </a>
      </div>
    </>
  );
}
function Sandbox() {
  const [metadata, set] = state(null),
    [error, show] = state("");
  return (
    <>
      <p>
        Inspect a schema from your sandbox without uploading credentials,
        customer rows or a schema to SuiteMind.
      </p>
      <div className="deskCard">
        <h2>Read-only connection</h2>
        <ol>
          <li>
            Use the SuiteMind repository on a trusted computer. Configure an
            authorized sandbox and OAuth access token outside the browser.
          </li>
          <li>
            In the project directory, run{" "}
            <code>npm run sandbox -- customer</code>. This requests metadata
            only.
          </li>
          <li>
            Open the generated field list below. The file stays in this tab.
          </li>
        </ol>
        <a
          className="reading"
          href="https://github.com/ManojMohite2002/suitemind-ai/blob/main/SANDBOX.md"
          target="_blank"
          rel="noreferrer"
        >
          Connection guide <ArrowUpRight />
        </a>
        <label>
          Open field list
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files[0];
              set(null);
              show("");
              if (!f) return;
              try {
                if (f.size > 500000) throw Error();
                const data = JSON.parse(await f.text());
                if (
                  data.format !== "suitemind-schema-v1" ||
                  !Array.isArray(data.fields) ||
                  !data.fields.every((x) => typeof x === "string") ||
                  typeof data.record !== "string"
                )
                  throw Error();
                track({ kind: "use", feature: "Sandbox" });
                set(data);
              } catch {
                show("Choose a SuiteMind sandbox field list.");
              }
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {metadata && (
          <>
            <h3>
              {metadata.record} · {metadata.fields.length} fields
            </h3>
            <div className="tagList">
              {metadata.fields.map((x, i) => (
                <code key={i}>{x}</code>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
const tools = {
  documents: Documents,
  architecture: Architecture,
  interview: Coach,
  insights: Activity,
  sandbox: Sandbox,
};
export default function Workbench({ route, back, ...props }) {
  const Tool = tools[route];
  return (
    <div className="desk" key={route}>
      <div className="deskInner">
        <button className="deskBack" onClick={back}>
          <ArrowLeft />
          Chat
        </button>
        <h1>{routes[route]}</h1>
        <div className="deskTabs">
          {Object.entries(routes).map(([k, name], i) => {
            const Icon = icons[i];
            return (
              <a
                key={k}
                aria-current={route === k ? "page" : undefined}
                href={"#/" + k}
              >
                <Icon />
                {name}
              </a>
            );
          })}
        </div>
        <Tool {...props} />
      </div>
    </div>
  );
}
