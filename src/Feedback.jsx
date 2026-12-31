import React, { useState, useEffect, useRef } from "react";
import { ThumbsUp, ThumbsDown, Flag } from "lucide-react";
import { categories, areas, validateFeedback } from "./feedbackRules.mjs";
import "./feedback.css";
export function openFeedback(detail = {}) {
  window.dispatchEvent(new CustomEvent("sm-feedback", { detail }));
}
export function Rate({ feature, question, answer }) {
  const [sent, set] = useState(false);
  function open(rating) {
    openFeedback({ feature, question, answer, rating, done: () => set(true) });
  }
  return (
    <div className="smRate">
      {sent ? (
        <small role="status">Feedback received</small>
      ) : (
        <>
          <button onClick={() => open("helpful")}>
            <ThumbsUp />
            Helpful
          </button>
          <button onClick={() => open("unhelpful")}>
            <ThumbsDown />
            Not helpful
          </button>
        </>
      )}
      <button onClick={() => open("none")}>
        <Flag />
        Report issue
      </button>
    </div>
  );
}
export function Feedback() {
  const ref = useRef();
  const [entry, start] = useState(null);
  useEffect(() => {
    const open = (e) => {
      if (!ref.current.open) {
        start(e.detail);
        ref.current.showModal();
        ref.current.scrollTop = 0;
      }
    };
    window.addEventListener("sm-feedback", open);
    return () => window.removeEventListener("sm-feedback", open);
  }, []);
  return (
    <dialog
      ref={ref}
      className="privacyPanel smFeedback"
      aria-label="SuiteMind feedback"
      onClose={() => start(null)}
    >
      {entry && <Form entry={entry} close={() => ref.current.close()} />}
    </dialog>
  );
}
function Form({ entry, close }) {
  const [stage, go] = useState("edit"),
    [key] = useState(() => "fb_" + crypto.randomUUID()),
    [lookup, enter] = useState(""),
    [busy, wait] = useState(false),
    [message, tell] = useState(""),
    [status, update] = useState("");
  const [feature, area] = useState(entry.feature || "Other"),
    [category, select] = useState(
      entry.rating === "none" ? "Incorrect information" : "General",
    ),
    [comment, write] = useState(""),
    [share, include] = useState(false);
  const [question, editQ] = useState(entry.question?.slice(0, 1500) || ""),
    [answer, editA] = useState(entry.answer?.slice(0, 4000) || "");
  const rating = entry.rating || "none";
  const data = {
    feature,
    category,
    rating,
    comment,
    share,
    ...(share ? { question, answer } : {}),
  };
  const required =
    rating === "none" || ["Bug", "Feature request"].includes(category);
  const target = stage === "manage" ? lookup.trim() : key;
  async function send(action) {
    if (busy) return;
    tell("");
    if (action === "submit") {
      const issue = validateFeedback(data);
      if (issue)
        return tell(
          issue === 422
            ? "Remove sensitive information, IDs or keys from the text."
            : "Add the required details and check any shared excerpts.",
        );
    }
    if (action === "delete" && !confirm("Permanently delete this feedback?"))
      return;
    if (!/^fb_[a-f0-9-]{36}$/.test(target))
      return tell("Enter a valid private receipt.");
    wait(true);
    try {
      const r = await fetch(
        import.meta.env.BASE_URL === "/suitemind-ai/"
          ? "https://suitemind-ai.maheshmohite6520.workers.dev/api/feedback"
          : "/api/feedback",
        {
          method: "POST",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            action,
            key: target,
            ...(action === "submit" ? { data } : {}),
          }),
        },
      );
      if (!r.ok && r.status !== 409)
        return tell(
          {
            400: "Check the receipt or required fields.",
            404: "Receipt not found or expired.",
            422: "Remove sensitive information and try again.",
            429: "Please wait a minute before trying again.",
          }[r.status] || "Service unavailable. Please retry.",
        );
      if (action === "submit") {
        entry.done?.();
        go("sent");
        update("");
        if (r.status === 409)
          tell("This receipt was already submitted. Edits were not saved.");
      }
      if (action === "status") update((await r.json()).status);
      if (action === "delete") go("deleted");
    } catch {
      tell("Could not confirm the request. Retry or check your receipt.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <small>SUITEMIND AI · FEEDBACK</small>
      <h2>
        {stage === "edit"
          ? rating === "helpful"
            ? "Helpful answer"
            : rating === "unhelpful"
              ? "What could improve?"
              : "Report or suggest"
          : stage === "sent"
            ? "Feedback received"
            : stage === "deleted"
              ? "Feedback deleted"
              : "Manage feedback"}
      </h2>
      <fieldset disabled={busy}>
        {stage === "edit" && (
          <>
            {!entry.feature && (
              <label>
                Area
                <select value={feature} onChange={(e) => area(e.target.value)}>
                  {areas.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Category
              <select value={category} onChange={(e) => select(e.target.value)}>
                {categories.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Comment {required ? "(required)" : "(optional)"}
              <textarea
                maxLength={1000}
                rows={3}
                placeholder="What happened or what would help?"
                value={comment}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            {entry.question && entry.answer && (
              <>
                <label className="smCheck">
                  <input
                    type="checkbox"
                    checked={share}
                    onChange={(e) => include(e.target.checked)}
                  />
                  Include question and answer excerpts
                </label>
                {share && (
                  <>
                    <p>
                      Only the text below will be attached. Long answers are
                      shortened. Redact private details before sending.
                    </p>
                    <label>
                      Question excerpt
                      <textarea
                        rows={2}
                        maxLength={1500}
                        value={question}
                        onChange={(e) => editQ(e.target.value)}
                      />
                    </label>
                    <label>
                      Answer excerpt
                      <textarea
                        rows={4}
                        maxLength={4000}
                        value={answer}
                        onChange={(e) => editA(e.target.value)}
                      />
                    </label>
                  </>
                )}
              </>
            )}
            <p>
              Send {feature} feedback to the project owner for review. Stored
              separately in Cloudflare D1 for up to 90 days before scheduled
              cleanup.{" "}
              {share
                ? "Includes the edited excerpts."
                : "No chat, code or file is attached."}{" "}
              Use fictional details only.
            </p>
            <button className="agree" onClick={() => send("submit")}>
              {busy ? "Sending…" : "Send feedback"}
            </button>
            <button
              onClick={() => {
                go("manage");
                tell("");
              }}
            >
              Check a receipt
            </button>
          </>
        )}
        {stage === "sent" && (
          <>
            <p>
              Save this private receipt now. Anyone with it can check the status
              or delete the report. It is not saved on this device by SuiteMind.
            </p>
            <input
              readOnly
              aria-label="Private receipt"
              value={key}
              onFocus={(e) => e.target.select()}
            />
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(key);
                  tell("Receipt copied.");
                } catch {
                  tell("Select and copy the receipt manually.");
                }
              }}
            >
              Copy receipt
            </button>
          </>
        )}
        {stage === "manage" && (
          <label>
            Private receipt
            <input
              value={lookup}
              autoComplete="off"
              maxLength={39}
              onChange={(e) => {
                enter(e.target.value);
                update("");
                tell("");
              }}
            />
          </label>
        )}
        {["manage", "sent"].includes(stage) && (
          <>
            <button disabled={!target} onClick={() => send("status")}>
              Check status
            </button>
            {status && (
              <>
                <p role="status">Status · {status}</p>
                <button onClick={() => send("delete")}>Delete feedback</button>
              </>
            )}
          </>
        )}
        {message && <p role="status">{message}</p>}
        <button onClick={close}>{stage === "edit" ? "Cancel" : "Close"}</button>
      </fieldset>
    </>
  );
}
