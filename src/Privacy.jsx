import { consent, enabled } from "./analytics.mjs";
import React, { useEffect, useRef, useState } from "react";
import { privateData, clearDevice } from "./privacy.mjs";
import "./privacy.css";
const allowed = new Set();
const descriptions = {
  Chat: "Your question and, if memory is on, up to three earlier exchanges are sent to Cloudflare.",
  Code: "The selected code or the entire editor when nothing is selected, plus your troubleshooting notes, go to Cloudflare.",
  Documents:
    "Your question and the displayed passages go to Cloudflare. The original file stays in your browser.",
  Architecture:
    "Your proposed architecture and design details go to Cloudflare.",
  Interview: "Your practice question and answer go to Cloudflare.",
};
export function authorize(kind, ...parts) {
  if (parts.some((s) => s && privateData(s))) {
    alert(
      "Request blocked on this device. Remove possible credentials, email addresses or long IDs from the text or selected passages. Use fictional examples.",
    );
    return Promise.resolve(false);
  }
  if (allowed.has(kind)) return Promise.resolve(true);
  return new Promise((resolve) =>
    window.dispatchEvent(
      new CustomEvent("sm-review", { detail: { kind, resolve } }),
    ),
  );
}
export function Privacy() {
  const [stats, setStats] = useState(enabled);
  const dialog = useRef(),
    pending = useRef();
  const [kind, set] = useState(""),
    [version, change] = useState(0);
  useEffect(() => {
    const open = (e) => {
      if (dialog.current.open) {
        e.detail?.resolve?.(false);
        return;
      }
      pending.current = e.detail?.resolve;
      set(e.detail?.kind || "");
      dialog.current.showModal();
      dialog.current.scrollTop = 0;
    };
    const hash = () => {
      if (location.hash === "#/privacy") open({});
    };
    window.addEventListener("sm-review", open);
    window.addEventListener("hashchange", hash);
    hash();
    return () => {
      window.removeEventListener("sm-review", open);
      window.removeEventListener("hashchange", hash);
    };
  }, []);
  function finish(ok = false) {
    if (ok) allowed.add(kind);
    const done = pending.current;
    pending.current = null;
    dialog.current.close();
    if (location.hash === "#/privacy") history.replaceState(null, "", "#/");
    set("");
    change(version + 1);
    done?.(ok);
  }
  return (
    <dialog
      ref={dialog}
      className="privacyPanel"
      aria-labelledby="privacyTitle"
      onCancel={(e) => {
        e.preventDefault();
        finish();
      }}
    >
      <small>SUITEMIND AI · PUBLIC BETA</small>
      <h2 id="privacyTitle">{kind ? "Send to AI?" : "Privacy & terms"}</h2>
      {kind && (
        <>
          <p>
            {descriptions[kind] ||
              "The text shown for this tool goes to Cloudflare."}{" "}
            This allows future {kind.toLowerCase()} requests until you revoke
            permission or reload.
          </p>
          <p>
            Use fictional data only. Remove real customer details, internal code
            and secrets. AI answers can be wrong.
          </p>
          <div className="privacyActions">
            <button onClick={() => finish()}>Cancel</button>
            <button className="agree" onClick={() => finish(true)}>
              Agree & send
            </button>
          </div>
          <p>
            Analytics are optional and managed separately in Privacy & terms. By
            sending, you accept the beta terms below. Cancel to keep working
            locally.
          </p>
        </>
      )}
      {!kind && (
        <>
          <button className="agree" onClick={() => finish()}>
            Done
          </button>
          <h3>Optional anonymous analytics</h3>
          <p>
            Share this tab’s broad traffic source, feature usage, chat topics,
            response outcomes, quality signals and rounded wait times. No
            question text or visitor ID is saved in the analytics database.
          </p>
          <button
            aria-pressed={stats}
            onClick={() => setStats(consent(!stats))}
          >
            {stats ? "Stop sharing analytics" : "Share anonymous analytics"}
          </button>
          <p role="status">
            {stats
              ? "Sharing for this tab. Stop at any time."
              : "Off. All tools remain available."}
          </p>
          <h3>AI permissions</h3>
          <p>
            {allowed.size
              ? [...allowed].join(", ")
              : "No tools approved in this page session."}
          </p>
          {allowed.size > 0 && (
            <button
              onClick={() => {
                allowed.clear();
                change(version + 1);
              }}
            >
              Revoke all AI permissions
            </button>
          )}
          <p>
            Revocation applies to future requests. It cannot recall text already
            sent.
          </p>
        </>
      )}
      <details open={!kind} key={kind}>
        <summary>Privacy policy · version 4</summary>
        <p>
          Manoj Mohite operates this independent educational beta. GitHub Pages
          and Cloudflare handle network requests, including IP addresses. We use
          Cloudflare to serve the app, limit abuse, manage capacity and process
          AI requests. The status check runs without sending chat text.
        </p>
        <p>
          Chat can include three previous turns. Developer tools can send
          selected code or the entire editor. Document search runs locally and
          AI receives selected passages. Other AI tools send your submitted
          work. Even reference-only chat sends your question to the Worker. The
          app does not maintain a central chat log or advertising profiles.
        </p>
        <p>
          Feedback is voluntary and independent of analytics. The owner can
          review ratings, category, tool, comment and any chat excerpts you
          explicitly include. A separate Cloudflare D1 database holds reports,
          timestamps, receipt hashes and status. Use Feedback &amp; requests →
          Check a receipt to check or delete yours. Keep the receipt private.
          Device reset does not delete reports. Daily cleanup removes entries
          older than 90 days. Provider backups may last longer. Never include
          real personal or business information.
        </p>
        <p>
          Optional analytics are off by default. The setting lasts for this tab.
          If you opt in, Cloudflare receives short category labels and rounded
          durations and a broad response signal such as a retrieval, warning or
          service error. Feedback excerpts you choose to share may be assessed
          by the administrator. Assessments are removed with the report. We add
          these to separate daily totals in D1, without storing IP addresses,
          identifiers, URLs, filenames or message text in the analytics
          database. Totals are scheduled for removal after 90 UTC days.
          Providers may maintain recovery copies. Stopping sharing prevents
          future events. We cannot isolate your contribution to past totals.
        </p>
        <p>
          Saved chats (optional), learning progress and theme stay in this
          browser until cleared. Tab activity and daily reply counters use
          session storage. Unsaved drafts and opened files are held in memory.
          Downloaded files and other tabs or sites must be cleared separately.
        </p>
        <p>
          Cloud history is optional. The browser encrypts your backup before
          uploading it. It stays until you delete it. Keep your sign-in key
          safe. Losing it can prevent access and deletion. Use Cloud history →
          Delete cloud account to remove the active backup. Provider recovery
          copies may persist under their retention policies.
        </p>
        <p>
          The shared daily counter stores aggregate usage and service state
          without prompts. It rolls over on the first new request after midnight
          UTC. Hosting providers have separate data practices.
        </p>
        <a
          href="https://developers.cloudflare.com/workers-ai/platform/data-usage/"
          target="_blank"
          rel="noreferrer"
        >
          Cloudflare data use
        </a>{" "}
        ·{" "}
        <a
          href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement"
          target="_blank"
          rel="noreferrer"
        >
          GitHub privacy
        </a>
      </details>
      <details open={!kind} key={kind + "terms"}>
        <summary>Beta terms & accuracy</summary>
        <p>
          Use only material you have permission to share. Do not send real
          account records, confidential code, credentials or personal data. Do
          not automate abuse, evade limits or interfere with other users.
          Availability and usage limits may change.
        </p>
        <p>
          For learning only. Check responses against Oracle documentation and
          test code in an authorized sandbox. Do not rely on AI for payments,
          accounting decisions or production changes. SuiteMind AI is
          independent and is not affiliated with or endorsed by Oracle or
          NetSuite.
        </p>
      </details>
      {!kind && (
        <>
          <h3>Device data</h3>
          <p>
            Clear this site's chats, progress, theme and tab activity. Reloading
            also discards current work and signs you out. Cloud backups and
            usage limits remain.
          </p>
          <button
            onClick={() => {
              if (
                confirm(
                  "Clear local SuiteMind data and reload? Unsaved work will be lost. Keep your cloud key before signing out.",
                )
              ) {
                try {
                  consent(false);
                  clearDevice(localStorage, sessionStorage);
                  location.reload();
                } catch {
                  alert(
                    "Could not clear all data. Use your browser's site data controls.",
                  );
                }
              }
            }}
          >
            Clear device data
          </button>
          <p>
            For privacy questions, contact the{" "}
            <a
              href="https://manojmohite2002.github.io/mahesh-portfolio/"
              target="_blank"
              rel="noreferrer"
            >
              project owner via the portfolio
            </a>
            . Never post personal data or keys publicly.
          </p>
        </>
      )}
      <button onClick={() => finish()}>
        {kind ? "Cancel request" : "Close"}
      </button>
    </dialog>
  );
}
