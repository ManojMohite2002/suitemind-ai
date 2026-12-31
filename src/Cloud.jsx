import React, { useState } from "react";
import { Cloud, Copy, Trash2, RefreshCw, X, LockKeyhole } from "lucide-react";
import { createKey, unlock, seal, unseal } from "./vault.mjs";
import { normalize } from "./learn.mjs";
const endpoint =
  import.meta.env.BASE_URL === "/suitemind-ai/"
    ? "https://suitemind-ai.maheshmohite6520.workers.dev/api/vault"
    : "/api/vault";
export default function CloudPanel({
  turns,
  id,
  busy,
  progress,
  change,
  openChat,
  close,
  signed,
  onSign,
  leave,
}) {
  const [key, K] = useState(""),
    [make, M] = useState(false),
    [safe, S] = useState(false),
    [wait, W] = useState(false),
    [msg, A] = useState("");
  const store = signed?.data;
  async function sync(action, update) {
    if (wait) return;
    if (
      action === "delete" &&
      !confirm(
        "Delete this encrypted cloud account and all its saved chats? Local data stays on this device.",
      )
    )
      return;
    W(true);
    A("");
    try {
      const session = signed?.session || (await unlock(key.trim()));
      const payload = update ? await seal(session.key, update) : undefined;
      if (payload?.length > 730000)
        throw Error(
          "Cloud storage is full. Remove a chat or shorten this conversation.",
        );
      const response = await fetch(endpoint, {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: {
          authorization: "Bearer " + session.token,
          "content-type": "application/json",
        },
        body: JSON.stringify({ action, rev: signed?.rev, payload }),
      });
      if (!response.ok)
        throw Error(
          {
            404: "No account found. Check the sign-in key.",
            409: "This backup has changed. Refresh before saving again.",
            413: "Backup too large. Remove a chat first.",
            429: "Please wait one minute and try again.",
          }[response.status] || "Unable to reach cloud storage.",
        );
      const row = await response.json();
      if (action === "delete") {
        leave();
        A("Cloud account deleted.");
        return;
      }
      const data = await unseal(session.key, row.payload);
      onSign({ session, rev: row.rev, updated: row.updated, data });
      K("");
      M(false);
      S(false);
      A(action === "read" ? "Loaded your cloud history." : "Saved to cloud.");
    } catch (e) {
      A(
        e.name === "OperationError"
          ? "Could not decrypt this backup."
          : e.message || "Unable to save.",
      );
    } finally {
      W(false);
    }
  }
  function end() {
    K("");
    M(false);
    A("");
    S(false);
    close();
  }
  function saveChat() {
    const chats = [{ id, turns }, ...store.chats.filter((x) => x.id !== id)];
    if (chats.length > 15) {
      A("Remove a cloud chat before adding another.");
      return;
    }
    sync("save", { ...store, chats });
  }
  return (
    <div className="cloudBody">
      <button
        className="exit"
        onClick={end}
        disabled={wait}
        aria-label="Close cloud history"
      >
        <X />
      </button>
      <h2>
        <Cloud /> Cloud history
      </h2>
      <p>
        Optional encrypted backups. Only chats and progress you explicitly save
        are uploaded here.
      </p>
      <fieldset disabled={wait}>
        {!signed ? (
          <>
            <div className="authTabs">
              <button
                aria-pressed={!make}
                onClick={() => {
                  M(false);
                  K("");
                  A("");
                }}
              >
                Sign in
              </button>
              <button
                aria-pressed={make}
                onClick={() => {
                  if (!make) {
                    K(createKey());
                    M(true);
                    A("");
                  }
                }}
              >
                Create account
              </button>
            </div>
            {make ? (
              <>
                <p>
                  Your encrypted backup stays on Cloudflare until you delete the
                  cloud account. Save this private key in your password manager.
                  Anyone with it can open your history. A lost key cannot be
                  recovered.
                </p>
                <div className="signKey">
                  <input
                    readOnly
                    aria-label="New private key"
                    value={key}
                    onFocus={(e) => e.target.select()}
                  />
                  <button
                    aria-label="Copy key"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(key);
                        A("Key copied.");
                      } catch {
                        A("Select the key and copy it manually.");
                      }
                    }}
                  >
                    <Copy />
                  </button>
                </div>
                <label>
                  <input
                    type="checkbox"
                    checked={safe}
                    onChange={(e) => S(e.target.checked)}
                  />{" "}
                  I saved my private key
                </label>
                <button
                  className="cloudPrimary"
                  disabled={!safe}
                  onClick={() => sync("create", { chats: [], progress: null })}
                >
                  Create encrypted account
                </button>
              </>
            ) : (
              <>
                <label>
                  Private sign-in key
                  <input
                    type="password"
                    autoComplete="off"
                    aria-label="Private sign-in key"
                    placeholder="sm1_…"
                    value={key}
                    onChange={(e) => K(e.target.value)}
                  />
                </label>
                <button
                  className="cloudPrimary"
                  disabled={!key.trim()}
                  onClick={() => sync("read")}
                >
                  Open my history
                </button>
              </>
            )}
            <p>
              Sign-in lasts until you sign out or reload. Keep guest mode by
              closing this window.
            </p>
          </>
        ) : (
          <>
            <div className="sessionBar">
              <LockKeyhole /> Signed in{" "}
              <button
                onClick={() => sync("read")}
                title="Refresh cloud history"
              >
                <RefreshCw />
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  leave();
                  A("Signed out.");
                }}
              >
                Sign out
              </button>
            </div>
            <small>
              Last saved {new Date(signed.updated).toLocaleString()}
            </small>
            <h3>Learning progress</h3>
            <p>
              On this device · {progress.done.length}/35 lessons
              <br />
              In the cloud ·{" "}
              {store.progress
                ? store.progress.done.length + "/35 lessons"
                : "No backup yet"}
            </p>
            <div className="authTabs">
              <button
                onClick={() => {
                  if (
                    !store.progress ||
                    confirm(
                      "Replace the saved cloud progress with this device’s progress?",
                    )
                  )
                    sync("save", { ...store, progress });
                }}
              >
                Back up progress
              </button>
              <button
                disabled={!store.progress}
                onClick={() => {
                  if (
                    confirm(
                      "Replace local progress and bookmarks with the cloud copy?",
                    )
                  ) {
                    change(normalize(store.progress));
                    A("Progress restored on this device.");
                  }
                }}
              >
                Restore locally
              </button>
            </div>
            <h3>Cloud chats · {store.chats.length}/15</h3>
            <button
              className="cloudPrimary"
              disabled={busy || !turns.length}
              onClick={saveChat}
            >
              {store.chats.some((c) => c.id === id)
                ? "Update this cloud chat"
                : "Save current chat to cloud"}
            </button>
            {store.chats.map((c) => (
              <div className="cloudChat" key={c.id}>
                <button
                  disabled={busy}
                  onClick={() => {
                    openChat(c);
                    end();
                  }}
                >
                  <span>{c.turns[0].q}</span>
                </button>
                <button
                  aria-label="Delete cloud chat"
                  onClick={() => {
                    if (confirm("Remove this chat from cloud history?"))
                      sync("save", {
                        ...store,
                        chats: store.chats.filter((x) => x.id !== c.id),
                      });
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <p>
              Opening a chat does not turn on local saving. Local copies and
              restored progress remain after sign-out.
            </p>
            <button
              className="danger"
              disabled={busy}
              onClick={() => sync("delete")}
            >
              Delete cloud account
            </button>
          </>
        )}
      </fieldset>
      <p role="status">{wait ? "Working…" : msg}</p>
    </div>
  );
}
