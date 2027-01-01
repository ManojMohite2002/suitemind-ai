import { dimensions, channel } from "./metrics.mjs";
const key = "sm.stats.v2";
export function enabled() {
  try {
    return sessionStorage.getItem(key) === "yes";
  } catch {
    return false;
  }
}
export function track(event) {
  if (!enabled() || !dimensions(event)) return;
  const endpoint =
    import.meta.env.BASE_URL === "/suitemind-ai/"
      ? "https://suitemind-ai.maheshmohite6520.workers.dev/api/metrics"
      : "/api/metrics";
  fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    body: JSON.stringify(event),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {});
}
export function consent(value) {
  try {
    if (!value) sessionStorage.removeItem(key);
    else if (!enabled()) {
      sessionStorage.setItem(key, "yes");
      if (!sessionStorage.getItem("sm.counted")) {
        sessionStorage.setItem("sm.counted", "yes");
        track({
          kind: "session",
          channel: channel(location.href, document.referrer),
        });
      }
    }
  } catch {}
  return enabled();
}
