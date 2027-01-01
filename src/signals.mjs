export const signals = [
  "retrieved",
  "no-live-source",
  "document-cited",
  "document-unsupported",
  "warning",
  "direct",
  "quota",
  "budget",
  "session",
  "cooldown",
  "verification",
  "timeout",
  "unavailable",
  "reference",
  "unanswered",
  "rate-limit",
  "blocked",
  "cancelled",
  "error",
];
export function signalFor(r, text = "", error = false, aborted = false) {
  if (aborted) return "cancelled";
  const status = r?.headers.get("X-AI-Status");
  if (
    [
      "quota",
      "budget",
      "cooldown",
      "session",
      "verification",
      "timeout",
      "unavailable",
    ].includes(status)
  )
    return status;
  if (r?.status === 429) return "rate-limit";
  if (r?.status === 422) return "blocked";
  if (error || !r?.ok) return "error";
  const mode = r.headers.get("X-Answer-Mode");
  if (mode === "expression" || mode === "unit-table") return "direct";
  if (mode) return mode === "unanswered" ? "unanswered" : "reference";
  if (status === "document-unsupported" || status === "document-cited")
    return status;
  if (text.includes("Check before relying on this answer")) return "warning";
  try {
    const refs = JSON.parse(
      decodeURIComponent(r.headers.get("X-Reading") || "[]"),
    );
    if (refs.some((ref) => ref?.kind === "Oracle · retrieved"))
      return "retrieved";
  } catch {}
  return "no-live-source";
}
