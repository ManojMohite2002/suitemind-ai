export function privateData(value) {
  const s = value.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, "");
  return /fb_[a-f0-9-]{36}|sm1_[A-Za-z0-9_-]{43}|-----BEGIN|\b(?:password|passwd|secret|api[_ -]?key|authorization|token|access[_ -]?token|refresh[_ -]?token|client[_ -]?secret|consumer[_ -]?secret|private[_ -]?key)["']?\s*[:=]\s*["']?[^\s"']+|\bBearer\s+[\w.-]{8,}|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{10,}\b|\b(?:\d[ -]?){12,18}\d\b|\b(?:gh[pousr]_|github_pat_|sk-)[\w-]{16,}|\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/i.test(
    s,
  );
}
export function safeSource(raw) {
  try {
    const u = new URL(raw);
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      ["docs.oracle.com", "manojmohite2002.github.io", "github.com"].includes(
        u.hostname,
      )
    )
      return u.href;
  } catch {}
}
export function clearDevice(local, session) {
  for (const key of ["suiteChats", "suiteProgress", "suiteTheme"])
    local.removeItem(key);
  session.removeItem("sm.activity");
}
