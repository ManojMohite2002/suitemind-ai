export { SuiteBudget } from "./budget.mjs";
import { ledger } from "./budget.mjs";
import { vaultRequest } from "./cloud.mjs";
export { SuiteVault } from "./cloud.mjs";
import { service } from "./handler.mjs";
import catalog from "../src/lessons.json";
import notes from "./notes.json";
const chat = service(catalog, notes);
const pages = "https://manojmohite2002.github.io";
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/api/status" && req.method === "GET") {
      const headers = {
        "Access-Control-Allow-Origin": pages,
        "Cache-Control": "no-store",
      };
      try {
        return Response.json(await ledger(env, { type: "status" }), {
          headers,
        });
      } catch {
        return Response.json({ reason: "cooldown" }, { status: 503, headers });
      }
    }
    const cloud = url.pathname === "/api/vault";
    if (cloud && ![pages, url.origin].includes(req.headers.get("origin")))
      return new Response(null, { status: 403 });
    const handler = cloud
      ? vaultRequest
      : (request, bindings) => chat(request, bindings, true);
    if (!cloud && url.pathname !== "/api/chat")
      return new Response("Not found", { status: 404 });
    if (req.headers.get("origin") !== pages) return handler(req, env);
    const cors = {
      "Access-Control-Allow-Origin": pages,
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Expose-Headers":
        "X-Reading, X-AI-Status, X-Answer-Mode, X-SuiteMind-Revision, Retry-After",
      Vary: "Origin",
    };
    if (req.method === "OPTIONS")
      return new Response(null, { status: 204, headers: cors });
    const result = await handler(req, env);
    const headers = new Headers(result.headers);
    for (const [key, value] of Object.entries(cors)) headers.set(key, value);
    return new Response(result.body, { status: result.status, headers });
  },
};
