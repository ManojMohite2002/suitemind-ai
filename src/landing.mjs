function route() {
  if (location.hash.startsWith("#/"))
    location.replace("./workspace.html" + location.search + location.hash);
}
route();
window.addEventListener("hashchange", route);
const source = new URLSearchParams(location.search)
  .get("utm_source")
  ?.toLowerCase();
if (["linkedin", "portfolio", "github"].includes(source)) {
  for (const link of document.querySelectorAll('a[href^="./workspace.html"]')) {
    const url = new URL(link.href);
    url.searchParams.set("utm_source", source);
    link.href = url.href;
  }
}
document.querySelector("#copy").addEventListener("click", async () => {
  const url = document.querySelector("link[rel=canonical]").href;
  const notice = document.querySelector("#notice");
  try {
    await navigator.clipboard.writeText(url);
    notice.textContent = "Link copied.";
  } catch {
    notice.textContent = "Copy this link manually — " + url;
  }
});
