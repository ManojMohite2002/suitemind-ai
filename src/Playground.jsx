import { signalFor } from "./signals.mjs";
import { Rate } from "./Feedback.jsx";
import { authorize } from "./Privacy.jsx";
import { safeSource } from "./privacy.mjs";
import { limited, counted } from "./Capacity.jsx";
import { inspectCalls } from "./cost.mjs";
import { recordActivity } from "./desk.mjs";
import React, { useState, useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { EditorView, keymap } from "@codemirror/view";
import { EditorState, Compartment } from "@codemirror/state";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import { linter } from "@codemirror/lint";
import {
  ArrowLeft,
  FileCode2,
  Download,
  FolderOpen,
  WrapText,
  RotateCcw,
  CheckCircle2,
  TriangleAlert,
  ShieldCheck,
  Sparkles,
  Bug,
  Square,
  ChevronDown,
} from "lucide-react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import {
  diagnose,
  templates,
  filename,
  limit,
  requestText,
} from "./playground.mjs";
import { streamText } from "./stream.mjs";
import "./playground.css";
const first = "User event";
const startName = (key) => key.toLowerCase().replace(/[^a-z]+/g, "-") + ".js";
const wrap = new Compartment();
function lint(view) {
  return diagnose(view.state.doc.toString())
    .filter((x) => x.line)
    .map((x) => {
      const line = view.state.doc.line(x.line);
      const from = Math.min(line.to, line.from + (x.col || 0));
      return {
        from,
        to: Math.min(from + 1, line.to),
        severity: "warning",
        message: x.message,
      };
    });
}
export default function Playground({
  lang,
  back,
  incoming,
  components,
  Clip,
  visible,
}) {
  const host = useRef(),
    editor = useRef(),
    file = useRef(),
    ctrl = useRef(),
    previous = useRef();
  const [template, T] = useState(first),
    [name, N] = useState(startName(first)),
    [code, C] = useState(templates[first]),
    [wrapped, W] = useState(true);
  const [issues, D] = useState([]),
    [cursor, P] = useState({ line: 1, column: 1, size: 0 }),
    [info, F] = useState(""),
    [problem, H] = useState("");
  const [answer, A] = useState(null),
    [running, R] = useState(false),
    [pending, B] = useState(false);
  const [baseline, setBaseline] = useState(templates[first]);
  const dirty = code !== baseline;
  const analysis = React.useMemo(() => inspectCalls(code), [code]);
  function inspect(value) {
    D(diagnose(value));
    B(false);
  }
  useEffect(() => {
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: code,
        extensions: [
          basicSetup,
          javascript(),
          oneDark,
          linter(lint, { delay: 450 }),
          wrap.of(EditorView.lineWrapping),
          EditorView.contentAttributes.of({
            "aria-label": "SuiteScript editor",
            spellcheck: "false",
            autocapitalize: "off",
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              C(update.state.doc.toString());
              B(true);
              F("");
            }
            if (update.selectionSet || update.docChanged) {
              const sel = update.state.selection.main,
                line = update.state.doc.lineAt(sel.head);
              P({
                line: line.number,
                column: sel.head - line.from + 1,
                size: sel.to - sel.from,
              });
            }
          }),
          keymap.of([
            {
              key: "Mod-Enter",
              run: (v) => {
                inspect(v.state.doc.toString());
                return true;
              },
            },
          ]),
        ],
      }),
    });
    editor.current = view;
    return () => {
      view.destroy();
      ctrl.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (visible) editor.current.requestMeasure();
  }, [visible]);
  useEffect(() => {
    const id = setTimeout(() => inspect(code), 350);
    return () => clearTimeout(id);
  }, [code]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function load(text, label, key = "") {
    if (text.length > limit) {
      F("This file exceeds the 64 KiB editor limit.");
      return;
    }
    if (
      dirty &&
      !window.confirm(
        "Replace the current script? Download a copy first if you want to keep it.",
      )
    )
      return;
    ctrl.current?.abort();
    ctrl.current = null;
    R(false);
    A(null);
    F("");
    H("");
    const v = editor.current;
    v.dispatch({
      changes: { from: 0, to: v.state.doc.length, insert: text },
      selection: { anchor: 0 },
      scrollIntoView: true,
    });
    setBaseline(key ? text : null);
    N(label);
    T(key);
    inspect(text);
  }
  useEffect(() => {
    if (incoming && incoming !== previous.current) {
      previous.current = incoming;
      load(incoming.text, "chat-example.js");
    }
  }, [incoming]);
  function exportFile() {
    const a = document.createElement("a");
    a.download = filename(name);
    a.href = URL.createObjectURL(
      new Blob([code], { type: "text/javascript;charset=utf-8" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    setBaseline(code);
    F("Download requested.");
    N(a.download);
  }
  function jump(x) {
    const view = editor.current,
      line = view.state.doc.line(Math.min(x.line, view.state.doc.lines));
    view.dispatch({
      selection: { anchor: Math.min(line.to, line.from + (x.col || 0)) },
      scrollIntoView: true,
    });
    view.focus();
  }
  const source = () =>
    editor.current.state.selection.main.empty
      ? editor.current.state.doc.toString()
      : editor.current.state.sliceDoc(
          editor.current.state.selection.main.from,
          editor.current.state.selection.main.to,
        );
  async function ask(action) {
    if (running) return;
    const excerpt = source(),
      q = requestText(action, excerpt, problem);
    if (!excerpt.trim() || q.length > 3000) {
      F(
        "Select a smaller code excerpt or shorten the context. The AI request limit is 3,000 characters.",
      );
      return;
    }
    if (!(await authorize("Code", q))) return;
    const began = performance.now();
    const controller = new AbortController();
    const expiry = setTimeout(() => controller.abort(), 65000);
    ctrl.current = controller;
    R(true);
    F("");
    const result = { action, code, excerpt, text: "", refs: [] };
    const update = () => {
      if (ctrl.current === controller) A({ ...result });
    };
    update();
    let responseInfo;
    try {
      const r = await fetch(
        import.meta.env.BASE_URL === "/suitemind-ai/"
          ? "https://suitemind-ai.maheshmohite6520.workers.dev/api/chat"
          : "/api/chat",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            mode: action === "Debug" ? "Debug" : "Detailed",
            q,
            lang,
            history: [],
            referenceOnly: limited(),
          }),
        },
      );
      responseInfo = r;
      counted(r);
      if (!r.ok) {
        result.error = {
          422: "Remove credentials, personal information or long numeric IDs.",
          429: "Too many requests. Try again in a minute.",
        }[r.status];
        throw Error();
      }
      result.mode = r.headers.get("X-Answer-Mode") || "model";
      result.refs = JSON.parse(
        decodeURIComponent(r.headers.get("X-Reading") || "[]"),
      );
      result.text = await streamText(r, (text) => {
        result.text = text;
        update();
      });
    } catch (e) {
      result.error =
        result.error ||
        (controller.signal.aborted
          ? "Stopped."
          : "AI unavailable. Your script and local checks are still available.");
    } finally {
      update();
      clearTimeout(expiry);
      recordActivity(
        "Playground",
        performance.now() - began,
        result.mode || "model",
        !result.error,
        "Other",
        signalFor(
          responseInfo,
          result.text,
          !!result.error,
          controller.signal.aborted,
        ),
      );
      if (ctrl.current === controller) R(false);
    }
  }
  return (
    <div className="studio" hidden={!visible}>
      <div className="studioTop">
        <button onClick={back}>
          <ArrowLeft />
          Chat
        </button>
        <h2>SuiteScript Playground</h2>
        <small>2.1</small>
        <label className="picker">
          <FileCode2 />
          <select
            aria-label="Script template"
            value={template}
            onChange={(e) =>
              load(
                templates[e.target.value],
                startName(e.target.value),
                e.target.value,
              )
            }
          >
            <option value="" disabled>
              Custom script
            </option>
            {Object.keys(templates).map((key) => (
              <option key={key}>{key}</option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <input
          type="file"
          accept=".js,.txt"
          ref={file}
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (f.size > limit || !/[.](js|txt)$/i.test(f.name)) {
              F("Choose a .js or .txt file up to 64 KiB.");
              return;
            }
            try {
              load(await f.text(), filename(f.name.replace(/\.txt$/i, "")));
            } catch {
              F("Unable to open file.");
            }
          }}
        />
        <button onClick={() => file.current.click()} title="Open file">
          <FolderOpen />
          Open
        </button>
        <button
          className="primary"
          disabled={!code.trim()}
          onClick={exportFile}
        >
          <Download />
          Download
        </button>
      </div>
      <div className="bench">
        <div className="editorPane">
          <div className="filebar">
            <FileCode2 />
            <input
              aria-label="Script filename"
              value={name}
              onChange={(e) => N(e.target.value)}
              onBlur={() => N(filename(name))}
            />
            {dirty && <small title="In-memory changes">●</small>}
            <button
              title="Toggle line wrapping"
              aria-pressed={wrapped}
              onClick={() => {
                editor.current.dispatch({
                  effects: wrap.reconfigure(
                    wrapped ? [] : EditorView.lineWrapping,
                  ),
                });
                W(!wrapped);
              }}
            >
              <WrapText />
            </button>
            <button
              title="Reset template"
              onClick={() =>
                load(
                  templates[template || first],
                  startName(template || first),
                  template || first,
                )
              }
            >
              <RotateCcw />
            </button>
            <Clip value={code} />
          </div>
          <div className="host" ref={host} />
          <div className="filefoot">
            <small>
              Ln {cursor.line} · Col {cursor.column}
            </small>
            <small>
              {cursor.size
                ? cursor.size + " selected"
                : code.length + " characters"}
            </small>
            <small>JavaScript</small>
          </div>
        </div>
        <div className="inspector">
          <div className="validation">
            <div className="studioRow">
              <strong>
                <ShieldCheck />
                Local checks
              </strong>
              <button onClick={() => inspect(code)} title="Ctrl / Cmd + Enter">
                Validate
              </button>
            </div>
            <div role="status">
              {pending ? (
                "Checking…"
              ) : issues.length ? (
                <>
                  <strong className="warn">
                    <TriangleAlert />
                    {issues.length} {issues.length === 1 ? "issue" : "issues"}{" "}
                    found
                  </strong>
                  {issues.map((issue, i) =>
                    issue.line ? (
                      <button
                        className="issue"
                        key={i}
                        onClick={() => jump(issue)}
                      >
                        Line {issue.line} · {issue.message}
                      </button>
                    ) : (
                      <p key={i}>{issue.message}</p>
                    ),
                  )}
                </>
              ) : (
                <strong className="clean">
                  <CheckCircle2 />
                  No issues detected
                </strong>
              )}
            </div>
            <p>
              Syntax and selected API checks only. Test in a NetSuite sandbox.
              Drafts stay in this tab until you reload or close it.
            </p>
          </div>
          <div className="assist costReview">
            <strong>Governance estimate</strong>
            {analysis.invalid ? (
              <p>Fix syntax to estimate usage.</p>
            ) : (
              <>
                <h3>
                  {analysis.min === analysis.max
                    ? analysis.min
                    : analysis.min + "–" + analysis.max}{" "}
                  units · {analysis.calls.length} known calls
                </h3>
                <small>
                  One visit per recognized call. Actual paths, record types and
                  loop counts vary. Unknown calls excluded.
                </small>
                {analysis.calls.map((x, i) => (
                  <button key={i} onClick={() => jump(x)}>
                    L{x.line} · {x.key} ·{" "}
                    {x.min === x.max ? x.min : x.min + "–" + x.max}{" "}
                    {x.loop ? " · repeated" : ""}
                  </button>
                ))}
                {analysis.legacy.map((x, i) => (
                  <button key={i} onClick={() => jump(x)}>
                    L{x.line} · {x.id} → {x.target}
                  </button>
                ))}
              </>
            )}
          </div>
          <div className="assist">
            <strong>
              <Sparkles />
              AI assistant
            </strong>
            <textarea
              aria-label="Context for AI"
              placeholder="Optional context or redacted error…"
              rows="2"
              value={problem}
              maxLength={700}
              onChange={(e) => H(e.target.value)}
            />
            <p>
              {cursor.size ? "Selected code" : "Full script"} and context go to
              Cloudflare only when you select an AI action. Remove private data
              first.
            </p>
            <div className="studioRow">
              {running ? (
                <button onClick={() => ctrl.current.abort()}>
                  <Square />
                  Stop
                </button>
              ) : (
                <>
                  <button
                    className="primary"
                    disabled={!code.trim()}
                    onClick={() => ask("Explain")}
                  >
                    <Sparkles />
                    Explain
                  </button>
                  <button disabled={!code.trim()} onClick={() => ask("Debug")}>
                    <Bug />
                    Debug
                  </button>
                </>
              )}
            </div>
            {!running && (
              <div className="studioRow">
                <button disabled={!code.trim()} onClick={() => ask("Review")}>
                  AI review
                </button>
                <button disabled={!code.trim()} onClick={() => ask("Migrate")}>
                  Migrate 1.0
                </button>
              </div>
            )}
            {info && <p role="status">{info}</p>}
          </div>
          {answer && (
            <article>
              <strong>
                {answer.action} ·{" "}
                {answer.excerpt === answer.code ? "Full script" : "Selection"}
              </strong>
              {answer.code !== code && (
                <p className="warn">
                  The script has changed since this review.
                </p>
              )}
              {running && !answer.text && <p role="status">Reviewing…</p>}
              <Markdown skipHtml remarkPlugins={[gfm]} components={components}>
                {answer.text}
              </Markdown>
              {answer.error && <p role="alert">{answer.error}</p>}
              {answer.refs.map((r) => (
                <a
                  key={r.url}
                  href={safeSource(r.url)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {r.kind} · {r.title} ↗
                </a>
              ))}
              {answer.text && !running && !answer.error && (
                <Rate feature="Playground" />
              )}
              {answer.text && <Clip value={answer.text} />}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
