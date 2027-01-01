import { signalFor } from "./signals.mjs";
import { Feedback, Rate, openFeedback } from "./Feedback.jsx";
import { classify } from "./metrics.mjs";
import { track } from "./analytics.mjs";
import { authorize, Privacy } from "./Privacy.jsx";
import { privateData, safeSource } from "./privacy.mjs";
import { Capacity, limited, counted } from "./Capacity.jsx";
import { contextFor, routes, pageKey, recordActivity } from "./desk.mjs";
import {
  Files,
  Workflow,
  Target,
  ChartNoAxesCombined,
  Plug,
  Pin,
  Brain,
} from "lucide-react";
import Learn from "./Learn.jsx";
import CloudPanel from "./Cloud.jsx";
import { Cloud, GraduationCap } from "lucide-react";
import { normalize } from "./learn.mjs";
import "./extras.css";
import { findLessons } from "./search.mjs";

import React, { useState as state, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import hl from "highlight.js/lib/core";
import js from "highlight.js/lib/languages/javascript";
import sql from "highlight.js/lib/languages/sql";
import "highlight.js/styles/github-dark.css";
import {
  ArrowDown,
  PanelLeft,
  SlidersHorizontal,
  ChevronDown,
  Search,
  Bookmark,
  MessageSquare,
  BriefcaseBusiness,
  Sparkles,
  ShieldCheck,
  Pencil,
  Globe2,
  ArrowUp,
  ArrowUpRight,
  Plus,
  Menu,
  Moon,
  Sun,
  BookOpen,
  Code2,
  Bug,
  MessagesSquare,
  Square,
  Library,
  Printer,
  Download,
  Trash2,
  RefreshCw,
  Copy,
  X,
} from "lucide-react";
import lessons from "./lessons.json";
import { streamText } from "./stream.mjs";
import "@fontsource-variable/manrope";
import "@fontsource-variable/source-serif-4";
import "./style.css";
hl.registerLanguage("javascript", js);
hl.registerLanguage("sql", sql);
const prompts = [
  [BookOpen, "Tutorial", "Walk me through order to cash with a real example."],
  [
    Code2,
    "Developer",
    "Write a SuiteScript 2.1 User Event to validate a sales order.",
  ],
  [Bug, "Debug", "Why is my saved search returning duplicate transactions?"],
  [
    MessagesSquare,
    "Interview",
    "Quiz me on Map/Reduce scripts and governance.",
  ],
];
function Clip({ value }) {
  const [label, set] = state("Copy");
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Select text manually");
        }
        setTimeout(() => set("Copy"), 1800);
      }}
    >
      <Copy />
      {label}
    </button>
  );
}
const Workbench = React.lazy(() => import("./Workbench.jsx"));
const Playground = React.lazy(() => import("./Playground.jsx"));
const EditContext = React.createContext(null);
function Block({ children }) {
  const sendToEditor = React.useContext(EditContext);
  const value = String(children?.props?.children ?? ""),
    lang = children?.props?.className
      ?.slice(9)
      ?.replace(/^suitescript$/i, "javascript");
  const [wrap, toggle] = state(false);
  return (
    <section>
      <div>
        <b>{lang || "Code"}</b>
        <button aria-pressed={wrap} onClick={() => toggle(!wrap)}>
          {wrap ? "Unwrap" : "Wrap"}
        </button>
        {sendToEditor && /^(javascript|js|suitescript)$/i.test(lang || "") && (
          <button onClick={() => sendToEditor(value)}>
            <Code2 />
            Edit
          </button>
        )}
        <Clip value={value} />
      </div>
      <pre className={wrap ? "wrap" : ""}>
        {hl.getLanguage(lang || "") ? (
          <code
            dangerouslySetInnerHTML={{
              __html: hl.highlight(value, { language: lang }).value,
            }}
          />
        ) : (
          value
        )}
      </pre>
    </section>
  );
}
const components = {
  pre: Block,
  img: () => null,
  a: ({ children }) => children,
};
function App() {
  const [route, navigate] = state(pageKey),
    [pinned, pin] = state(null),
    [memory, remember] = state(true);
  const isLearn = () => location.hash === "#/learn";
  const [learn, setLearn] = state(isLearn),
    [progress, setProgress] = state(() => {
      try {
        return normalize(JSON.parse(localStorage.suiteProgress));
      } catch {
        return normalize();
      }
    }),
    [signed, onSign] = state(null),
    [cloudVisible, displayCloud] = state(false),
    [cloudChat, fromCloud] = state(false);
  const cloud = useRef();
  function change(p) {
    setProgress(p);
    try {
      localStorage.suiteProgress = JSON.stringify(p);
    } catch {
      alert("Progress is only available in this tab.");
    }
  }
  function showCloud() {
    O(false);
    displayCloud(true);
    cloud.current.showModal();
  }
  const isStudio = () => location.hash === "#/playground";
  const [play, show] = state(isStudio),
    [mounted, mount] = state(isStudio),
    [incoming, loadCode] = state(null);
  function studio(text) {
    O(false);
    mount(true);
    show(true);
    if (text) loadCode({ text });
    location.hash = "/playground";
  }
  function toChat() {
    if (isStudio() || isLearn() || pageKey()) location.hash = "/";
    navigate("");
    setLearn(false);
    show(false);
    O(false);
  }
  useEffect(() => {
    const sync = () => {
      navigate(pageKey());
      const selected = isStudio();
      setLearn(isLearn());
      if (isLearn()) track({ kind: "use", feature: "Learning" });
      if (selected) mount(true);
      show(selected);
      O(false);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const [turns, set] = state([]),
    [mode, M] = state("Detailed"),
    [lang, L] = state("en"),
    [dark, D] = state(() => {
      try {
        return localStorage.suiteTheme === "dark";
      } catch {
        return false;
      }
    }),
    [open, O] = state(false),
    [busy, B] = state(false),
    [input, I] = state(""),
    [filter, F] = state(""),
    [saved, S] = state(() => {
      try {
        return JSON.parse(localStorage.suiteChats) || [];
      } catch {
        return [];
      }
    }),
    [id, J] = state(Date.now),
    [keep, K] = state(false);
  const ctrl = useRef(),
    lib = useRef(),
    panel = useRef();
  function save(list) {
    try {
      localStorage.suiteChats = JSON.stringify(list);
      S(list);
    } catch {
      K(false);
      alert("Browser storage unavailable. Download your chat to keep it.");
    }
  }
  function switchTo(c, remote = false) {
    toChat();
    if (busy) return;
    follow.current = true;
    showJump(false);
    pin(null);
    J(c?.id || Date.now());
    set(c?.turns || []);
    if (c?.turns?.length) {
      M(c.turns.at(-1).m || "Detailed");
      L(c.turns.at(-1).lang || "en");
    }
    K(!!c && !remote);
    fromCloud(remote);
    I("");
    O(false);
  }
  useEffect(() => {
    if (keep && !busy && turns.length)
      save([{ id, turns }, ...saved.filter((c) => c.id !== id)].slice(0, 15));
  }, [turns, busy, keep]);
  async function ask(question = input, m = mode, base = turns) {
    const q = question.trim();
    if (busy || !q || !(await authorize("Chat", q))) return;
    M(m);
    I("");
    B(true);
    O(false);
    const began = performance.now();
    const t = { q, a: "", refs: [], m, lang },
      update = () => set([...base, { ...t }]);
    update();
    follow.current = true;
    ctrl.current = new AbortController();
    const active = ctrl.current;
    const timeout = setTimeout(() => {
      t.error = "Answer timed out. Try a shorter question.";
      active.abort();
    }, 65000);
    let responseInfo;
    try {
      const history = contextFor(base, q, pinned, memory).filter(
        (t) => !privateData(t.q) && !privateData(t.a),
      );
      const r = await fetch(
        import.meta.env.BASE_URL === "/suitemind-ai/"
          ? "https://suitemind-ai.maheshmohite6520.workers.dev/api/chat"
          : "/api/chat",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            q,
            mode: m,
            lang,
            history,
            referenceOnly: limited(),
          }),
          signal: ctrl.current.signal,
        },
      );
      responseInfo = r;
      counted(r);
      if (!r.ok) {
        t.error = {
          422: "Remove personal data, credentials or long identifiers and try again.",
          429: "Please wait a minute before trying again.",
          413: "Shorten your question or start a new chat.",
        }[r.status];
        throw Error();
      }
      t.aiStatus = r.headers.get("X-AI-Status");
      t.sourceMode = r.headers.get("X-Answer-Mode");
      t.refs = JSON.parse(
        decodeURIComponent(r.headers.get("X-Reading") || "[]"),
      );
      t.a = await streamText(r, (a) => {
        t.a = a;
        update();
      });
    } catch (e) {
      t.error =
        t.error ||
        (e.message === "Incomplete stream"
          ? "Incomplete answer. Retry before using these steps or code."
          : e.name === "AbortError"
            ? "Stopped."
            : "Answer unavailable. Please retry later or browse the lessons.");
    } finally {
      clearTimeout(timeout);
      recordActivity(
        "Chat",
        performance.now() - began,
        t.sourceMode || "model",
        !t.error,
        classify(q),
        signalFor(responseInfo, t.a, !!t.error, active.signal.aborted),
      );
      update();
      B(false);
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([
        turns
          .map(
            (t) =>
              "## " +
              t.q +
              "\n\n" +
              t.a +
              "\n\n" +
              (t.error || "") +
              "\n" +
              t.refs.map((r) => r.url).join("\n"),
          )
          .join("\n\n"),
      ]),
    );
    a.download = "SuiteMind.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const textBox = useRef(),
    [collapsed, fold] = state(false),
    [query, search] = state(""),
    [page, rotate] = state(0),
    [jump, showJump] = state(false);
  const follow = useRef(true);
  useEffect(() => {
    if (learn || play || !turns.length || !follow.current) return;
    const area = panel.current;
    if (
      turns.at(-1).m === "Developer" &&
      turns.at(-1).a &&
      area.scrollHeight - area.scrollTop > area.clientHeight + 130
    ) {
      area.scrollTop = Math.max(
        0,
        area.lastElementChild.offsetTop - area.offsetTop,
      );
      follow.current = false;
      showJump(true);
    } else area.scrollTop = area.scrollHeight;
  }, [turns]);
  useEffect(() => {
    try {
      localStorage.suiteTheme = dark ? "dark" : "light";
    } catch {}
  }, [dark]);
  useEffect(() => {
    const resize = () => {
      if (window.innerWidth > 840) O(false);
    };
    window.addEventListener("resize", resize);
    const key = (e) => {
      if (e.key === "Escape") O(false);
      if (
        !isStudio() &&
        !isLearn() &&
        !pageKey() &&
        (e.metaKey || e.ctrlKey) &&
        e.key === "k"
      ) {
        e.preventDefault();
        O(false);
        textBox.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", key);
    };
  }, []);
  function bottom() {
    follow.current = true;
    panel.current.scrollTo({
      top: panel.current.scrollHeight,
      behavior: "smooth",
    });
  }
  const [libraryNotes, setNotes] = state(null);
  const [noteError, setNoteError] = state(false);
  function library() {
    if (!libraryNotes) {
      setNoteError(false);
      import("../server/notes.json")
        .then((data) => setNotes(data.default))
        .catch(() => setNoteError(true));
    }
    O(false);
    F("");
    lib.current.showModal();
  }
  const results = React.useMemo(
    () => findLessons(filter, lessons, libraryNotes || [], 35),
    [filter, libraryNotes],
  );
  const history = saved.filter((c) =>
    c.turns.some((t) => t.q.toLowerCase().includes(query.toLowerCase())),
  );
  const mark = <img alt="" src={import.meta.env.BASE_URL + "mark.svg"} />;
  const sample = page
    ? [
        [
          BookOpen,
          "Tutorial",
          "Explain three-way matching with a purchase example.",
        ],
        [
          Code2,
          "Developer",
          "Write a Suitelet that lists five customers using SuiteQL.",
        ],
        [Bug, "Debug", "Why does my workflow fail for one role?"],
        [
          MessagesSquare,
          "Interview",
          "Test my knowledge of user event scripts.",
        ],
      ]
    : prompts;
  const composer = (
    <footer>
      <Capacity />
      {memory && pinned !== null && turns[pinned] && (
        <button className="pinNote" onClick={() => pin(null)}>
          <Pin />
          Pinned · {turns[pinned].q.slice(0, 45)} <X />
        </button>
      )}
      <div className="box">
        <textarea
          ref={textBox}
          aria-label="Question"
          rows={2}
          maxLength={3000}
          placeholder={
            turns.length ? "Ask a follow-up…" : "Ask anything about NetSuite…"
          }
          value={input}
          onChange={(e) => I(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              ask();
            }
          }}
        />
        <div className="tools">
          <label className="picker">
            <SlidersHorizontal />
            <select
              aria-label="Answer mode"
              value={mode}
              onChange={(e) => M(e.target.value)}
            >
              {[
                "Quick",
                "Detailed",
                "Tutorial",
                "Developer",
                "Debug",
                "Interview",
              ].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <button
            className="book"
            title="Browse learning notes"
            onClick={library}
          >
            <Library />
            Notes
          </button>
          <button
            className="brain"
            aria-pressed={memory}
            title={memory ? "Disable chat memory" : "Enable chat memory"}
            aria-label="Use relevant earlier turns"
            onClick={() => remember(!memory)}
          >
            <Brain />
            <span>{memory ? "Memory on" : "Memory off"}</span>
          </button>
          <small>
            {input.length > 2500
              ? input.length + " / 3000"
              : busy
                ? "Generating…"
                : "Enter to send"}
          </small>
          <button
            className="send"
            aria-label={busy ? "Stop" : "Send"}
            disabled={!busy && !input.trim()}
            onClick={() => (busy ? ctrl.current.abort() : ask())}
          >
            {busy ? <Square /> : <ArrowUp />}
          </button>
        </div>
      </div>
      <p className="notice">
        <ShieldCheck />
        {memory
          ? "Up to 3 relevant turns go to Cloudflare."
          : "Only this question goes to Cloudflare."}{" "}
        Omit private data. Verify answers.
      </p>
    </footer>
  );
  return (
    <div
      className={
        "app " +
        (dark ? "dark " : "") +
        (open ? "open " : "") +
        (collapsed ? "fold " : "") +
        (turns.length ? "active" : "start")
      }
    >
      <Privacy />
      <Feedback />
      {open && (
        <button
          className="veil"
          aria-label="Close menu"
          onClick={() => O(false)}
        />
      )}
      <aside>
        <strong className="brand">
          {mark}SuiteMind <i>AI</i>
          <button
            className="mobile"
            aria-label="Close sidebar"
            onClick={() => O(false)}
          >
            <X />
          </button>
        </strong>
        <button
          className="new"
          disabled={busy}
          onClick={() => {
            switchTo();
            requestAnimationFrame(() => textBox.current?.focus());
          }}
        >
          <Plus />
          New chat
        </button>
        <button
          className={learn ? "playLink" : ""}
          onClick={() => {
            O(false);
            location.hash = "/learn";
          }}
        >
          <GraduationCap />
          Learning dashboard
        </button>
        <button className={play ? "playLink" : ""} onClick={() => studio()}>
          <Code2 />
          Code playground
        </button>
        <small className="groupCap">Workspace</small>
        {Object.entries(routes).map(([k, title], i) => {
          const Icon = [Files, Workflow, Target, ChartNoAxesCombined, Plug][i];
          return (
            <a
              key={k}
              className={route === k ? "playLink" : ""}
              href={"#/" + k}
              onClick={() => O(false)}
            >
              <Icon />
              {title}
            </a>
          );
        })}
        <button onClick={library}>
          <Library />
          Learning library <em>{lessons.length}</em>
        </button>
        <a
          href="https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/"
          target="_blank"
          rel="noreferrer"
        >
          <BookOpen />
          Oracle Help Center
          <ArrowUpRight />
        </a>
        <div className="history">
          <small>Saved chats</small>
          {saved.length > 0 && (
            <label className="filter">
              <Search />
              <input
                placeholder="Search chats"
                aria-label="Search saved chats"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          )}
        </div>
        <nav>
          {!saved.length ? (
            <div className="empty">
              <MessagesSquare />
              Save a conversation to find it here later.
            </div>
          ) : !history.length ? (
            "No matches"
          ) : (
            history.map((c) => (
              <div key={c.id} className={id === c.id ? "current" : ""}>
                <button disabled={busy} onClick={() => switchTo(c)}>
                  <MessageSquare />
                  <span>{c.turns[0].q}</span>
                </button>
                <button
                  aria-label="Delete saved chat"
                  onClick={() => {
                    if (id === c.id) K(false);
                    save(saved.filter((x) => x.id !== c.id));
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))
          )}
        </nav>
        <button
          onClick={() => {
            O(false);
            openFeedback();
          }}
        >
          Feedback &amp; requests
        </button>
        <button
          onClick={() => {
            O(false);
            window.dispatchEvent(new CustomEvent("sm-review"));
          }}
        >
          Privacy &amp; terms
        </button>
        <button onClick={showCloud}>
          <Cloud />
          Cloud history <em>{signed ? "Signed in" : "Sign in"}</em>
        </button>
        <label className="persist">
          <Bookmark />
          Save this chat locally
          <input
            type="checkbox"
            checked={keep}
            onChange={(e) => {
              K(e.target.checked);
              if (!e.target.checked) save(saved.filter((x) => x.id !== id));
            }}
          />
        </label>
        <a
          className="profile"
          href="https://manojmohite2002.github.io/mahesh-portfolio/"
        >
          <BriefcaseBusiness />
          Back to portfolio
          <ArrowUpRight />
        </a>
      </aside>
      <dialog ref={cloud} onClose={() => displayCloud(false)}>
        {cloudVisible && (
          <CloudPanel
            {...{ turns, id, busy, progress, change, signed, onSign }}
            close={() => cloud.current.close()}
            openChat={(c) => switchTo(c, true)}
            leave={() => {
              onSign(null);
              if (cloudChat) switchTo();
            }}
          />
        )}
      </dialog>
      <dialog ref={lib}>
        <button onClick={() => lib.current.close()} aria-label="Close">
          <X />
        </button>
        <h2>Learning library</h2>
        <p>35 NetSuite notes · Opens on GitHub</p>
        <input
          aria-label="Find a topic"
          placeholder="Search titles and note contents…"
          value={filter}
          onChange={(e) => F(e.target.value)}
        />
        {!libraryNotes && (
          <p role="status">
            {noteError
              ? "Note contents unavailable. Search by title or reopen to retry."
              : "Loading note contents…"}
          </p>
        )}
        {results.map((l) => (
          <div className="lessonRow" key={l.week}>
            <a
              target="_blank"
              rel="noreferrer"
              href={
                "https://github.com/ManojMohite2002/NetSuite-Learning/blob/main/" +
                l.path
              }
            >
              <div>
                {l.week} · {l.title}
                {l.passages?.length > 0 && (
                  <small className="excerpt">{l.passages[0]}</small>
                )}
              </div>
              <ArrowUpRight />
            </a>
            <button
              disabled={busy}
              aria-label={"Ask about " + l.title}
              onClick={() => {
                lib.current.close();
                toChat();
                I(
                  "Week " +
                    l.week +
                    " — " +
                    l.title +
                    ". Explain this lesson with a practical NetSuite example.",
                );
                M("Tutorial");
                requestAnimationFrame(() => textBox.current?.focus());
              }}
            >
              Ask
            </button>
          </div>
        ))}
        {(libraryNotes || noteError) && !results.length && (
          <p>No matching lessons</p>
        )}
      </dialog>
      <main inert={open}>
        <header>
          <button className="mobile" onClick={() => O(true)} aria-label="Menu">
            <Menu />
          </button>
          <button
            className="desktop"
            aria-label="Toggle sidebar"
            onClick={() => fold(!collapsed)}
          >
            <PanelLeft />
          </button>
          <b>
            {route
              ? routes[route]
              : learn
                ? "Learning"
                : play
                  ? "SuiteMind AI"
                  : turns.length
                    ? "Conversation"
                    : "NetSuite workspace"}
          </b>
          {!play && (
            <button title="Open playground" onClick={() => studio()}>
              <Code2 />
            </button>
          )}
          {!route && !play && !learn && turns.length > 0 && (
            <>
              <button
                title="New chat"
                disabled={busy}
                onClick={() => switchTo()}
              >
                <Plus />
              </button>
              <button title="Export Markdown" onClick={download}>
                <Download />
              </button>
              <button title="Print or save PDF" onClick={() => window.print()}>
                <Printer />
              </button>
            </>
          )}
          <label className="picker">
            <Globe2 />
            <select
              aria-label="Answer language"
              value={lang}
              onChange={(e) => L(e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="mr">मराठी</option>
            </select>
            <ChevronDown />
          </label>
          <button title="Switch theme" onClick={() => D(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
        </header>
        {route && (
          <React.Suspense fallback={<p>Loading workspace…</p>}>
            <Workbench
              route={route}
              back={toChat}
              lang={lang}
              progress={progress}
            />
          </React.Suspense>
        )}
        {learn && (
          <Learn
            progress={progress}
            change={change}
            busy={busy}
            back={toChat}
            ask={(l) => {
              toChat();
              I(
                "Week " +
                  l.week +
                  " — " +
                  l.title +
                  ". Explain this lesson with a practical NetSuite example.",
              );
              M("Tutorial");
              requestAnimationFrame(() => textBox.current?.focus());
            }}
          />
        )}
        {mounted && (
          <React.Suspense fallback={<p>Loading editor…</p>}>
            <Playground
              lang={lang}
              back={toChat}
              incoming={incoming}
              components={components}
              Clip={Clip}
              visible={play}
            />
          </React.Suspense>
        )}
        <EditContext.Provider value={studio}>
          <div
            style={route || play || learn ? { display: "none" } : undefined}
            className="scroll"
            ref={panel}
            onScroll={(e) => {
              const el = e.currentTarget;
              follow.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 90;
              showJump(!follow.current);
            }}
          >
            {!turns.length ? (
              <div className="home">
                <div className="hero">
                  <div className="intro">
                    <small>
                      <Sparkles />
                      NetSuite developer workspace
                    </small>
                    <h1>
                      What are you
                      <br /> <em>building today?</em>
                    </h1>
                  </div>
                </div>
                {composer}
                <div className="launchBar">
                  <a href="#/documents">
                    <Files />
                    Ask a document
                  </a>
                  <a href="#/architecture">
                    <Workflow />
                    Map a flow
                  </a>
                  <a href="#/interview">
                    <Target />
                    Practice interview
                  </a>
                </div>
                <div className="ideas">
                  <h2>Try a prompt</h2>
                  <button onClick={() => rotate(1 - page)}>
                    <RefreshCw />
                    Shuffle
                  </button>
                </div>
                <div className="grid">
                  {sample.map(([Icon, m, q]) => (
                    <button key={m} onClick={() => ask(q, m)}>
                      <div>
                        <Icon />
                        <ArrowUpRight />
                      </div>
                      <strong>{m}</strong>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              turns.map((t, i) => (
                <article key={i}>
                  <h3>{t.q}</h3>
                  <strong className="author">
                    {mark}SuiteMind <em>{t.m}</em>{" "}
                    {t.sourceMode === "unit-table"
                      ? " · Oracle usage table"
                      : t.sourceMode === "expression"
                        ? " · Checked expression"
                        : ""}
                  </strong>
                  <Markdown
                    skipHtml
                    remarkPlugins={[gfm]}
                    components={components}
                  >
                    {t.a}
                  </Markdown>
                  {["session", "budget", "cooldown"].includes(t.aiStatus) && (
                    <small>
                      AI paused ·{" "}
                      {t.aiStatus === "cooldown"
                        ? "Try again in a minute."
                        : "Try a shorter request or return after 00:00 UTC."}
                    </small>
                  )}
                  {t.aiStatus === "quota" && (
                    <small className="origin">
                      {t.lang === "hi"
                        ? "आज की AI सीमा पूरी हुई।"
                        : t.lang === "mr"
                          ? "आजची AI मर्यादा संपली आहे."
                          : "Daily AI allowance reached. Try generated answers again after 00:00 UTC."}
                    </small>
                  )}
                  {t.error && <p role="alert">{t.error}</p>}
                  {!t.a && !t.error && (
                    <p role="status">
                      {t.m === "Developer"
                        ? "Preparing and checking your answer…"
                        : "Preparing your answer…"}
                    </p>
                  )}
                  {!busy &&
                    !t.error &&
                    !t.sourceMode &&
                    t.a &&
                    !t.refs.length && (
                      <small className="origin">
                        General guidance · no matching reference found. Verify
                        account-specific details in Oracle Help.
                      </small>
                    )}
                  {t.refs.length > 0 && (
                    <details>
                      <summary>
                        Sources & further reading · {t.refs.length}
                        <small className="origin">
                          {t.refs.some((r) => r.kind === "Oracle · retrieved")
                            ? "Oracle page text retrieved"
                            : t.refs.some((r) => r.kind.startsWith("Reviewed"))
                              ? "Reviewed guidance · no live Oracle excerpt"
                              : "No live Oracle excerpt"}
                        </small>
                      </summary>
                      {t.refs.map((r) => (
                        <a
                          key={r.url}
                          href={safeSource(r.url)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <BookOpen />
                          <div>
                            {r.title}
                            <small>{r.kind}</small>
                            {r.preview && (
                              <small className="excerpt">{r.preview}</small>
                            )}
                          </div>
                          <ArrowUpRight />
                        </a>
                      ))}
                    </details>
                  )}
                  {t.a && !t.error && (!busy || i < turns.length - 1) && (
                    <Rate
                      key={id + "-" + i}
                      feature="Chat"
                      question={t.q}
                      answer={t.a}
                    />
                  )}
                  <div className="actions">
                    {t.a && <Clip value={t.a} />}
                    {t.a && !t.error && (
                      <button
                        aria-pressed={pinned === i && memory}
                        onClick={() => {
                          remember(true);
                          pin(pinned === i && memory ? null : i);
                        }}
                      >
                        <Pin />
                        {pinned === i && memory ? "Unpin" : "Pin context"}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        I(t.q);
                        M(t.m);
                        textBox.current.focus();
                      }}
                    >
                      <Pencil />
                      Edit question
                    </button>
                    {!busy && i === turns.length - 1 && (
                      <button
                        onClick={() => ask(t.q, mode, turns.slice(0, -1))}
                      >
                        <RefreshCw />
                        Regenerate
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
          {!route && !play && !learn && turns.length > 0 && (
            <>
              {jump && (
                <button className="jump" title="Latest answer" onClick={bottom}>
                  <ArrowDown />
                </button>
              )}
              {composer}
            </>
          )}
        </EditContext.Provider>
      </main>
    </div>
  );
}
import "./desk.css";
createRoot(document.querySelector("#root")).render(<App />);
