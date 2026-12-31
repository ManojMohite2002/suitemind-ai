import React, { useEffect, useState } from "react";
const endpoint =
  import.meta.env.BASE_URL === "/suitemind-ai/"
    ? "https://suitemind-ai.maheshmohite6520.workers.dev/api/status"
    : "/api/status";
const day = () => new Date().toISOString().slice(0, 10);
function used() {
  try {
    return Number(sessionStorage.getItem("sm-ai-" + day())) || 0;
  } catch {
    return 0;
  }
}
export function limited() {
  return used() >= 10;
}
export function counted(r) {
  if (r.ok && !r.headers.get("X-Answer-Mode"))
    try {
      sessionStorage.setItem("sm-ai-" + day(), String(used() + 1));
    } catch {}
  window.dispatchEvent(new Event("sm-capacity"));
}
export function Capacity() {
  const [data, set] = useState(null);
  useEffect(() => {
    let controller, timer;
    async function refresh() {
      controller?.abort();
      const c = (controller = new AbortController());
      try {
        const r = await fetch(endpoint, { signal: c.signal });
        if (!r.ok) throw Error();
        const d = await r.json();
        if (!c.signal.aborted) set(d);
      } catch {
        if (!c.signal.aborted) set(null);
      }
    }
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(refresh, 400);
    }
    refresh();
    window.addEventListener("sm-capacity", schedule);
    window.addEventListener("focus", schedule);
    const interval = setInterval(() => {
      if (!document.hidden) refresh();
    }, 120000);
    return () => {
      controller?.abort();
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", schedule);
      window.removeEventListener("sm-capacity", schedule);
    };
  }, []);
  const paused = limited() || data?.reason;
  const label = limited()
    ? "Tab allowance reached"
    : !data
      ? "AI status unknown"
      : data.reason === "cooldown"
        ? "AI temporarily paused"
        : data.reason === "quota"
          ? "Provider quota reached"
          : data.reason === "budget"
            ? "Daily budget reached"
            : data.remaining < 750
              ? "Limited AI capacity"
              : "AI budget available";
  return (
    <div
      role="status"
      style={{
        fontSize: 12,
        lineHeight: 1.5,
        textAlign: "center",
        padding: "4px 8px",
        color: "inherit",
      }}
      title={
        data
          ? "Estimated shared budget remaining: " +
            data.remaining +
            " / " +
            data.limit +
            " units. Daily reset at 00:00 UTC."
          : "Use reviewed references when AI is unavailable."
      }
    >
      {label} ·{" "}
      {paused
        ? "Reference mode"
        : " " + Math.max(0, 10 - used()) + " replies left in this tab"}
      {paused && data?.reason !== "cooldown" ? " · Reset 00:00 UTC" : ""}
    </div>
  );
}
