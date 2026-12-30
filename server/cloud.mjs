import { DurableObject } from "cloudflare:workers";
export class SuiteVault extends DurableObject {
  async update(action, rev, payload) {
    return this.ctx.storage.transaction(async (store) => {
      const row = await store.get("backup");
      if (action === "read") return row || { error: 404 };
      if (action === "create" ? !!row : !row || row.rev !== rev)
        return { error: 409 };
      if (action === "delete") {
        await store.delete("backup");
        return { deleted: true };
      }
      const next = { rev: crypto.randomUUID(), payload, updated: Date.now() };
      await store.put("backup", next);
      return next;
    });
  }
}
export async function vaultRequest(req, env) {
  const fail = (status) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (req.method !== "POST") return fail(405);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail(415);
  if (
    !/^Bearer [a-zA-Z0-9_-]{43}$/.test(req.headers.get("authorization") || "")
  )
    return fail(401);
  const token = req.headers.get("authorization").slice(7);
  if (
    !(
      await env.VAULT_LIMIT.limit({
        key: req.headers.get("cf-connecting-ip") || "local",
      })
    ).success
  )
    return fail(429);
  if (Number(req.headers.get("content-length")) > 740000) return fail(413);
  let body;
  try {
    const reader = req.body.getReader(),
      decoder = new TextDecoder();
    let size = 0,
      text = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 740000) {
        await reader.cancel();
        return fail(413);
      }
      text += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(text + decoder.decode());
  } catch {
    return fail(400);
  }
  const { action, rev, payload } = body || {};
  if (!["read", "create", "save", "delete"].includes(action)) return fail(400);
  if (["save", "delete"].includes(action) && typeof rev !== "string")
    return fail(400);
  if (
    ["create", "save"].includes(action) &&
    (typeof payload !== "string" || !/^[\w-]{16}\.[\w-]{22,}$/.test(payload))
  )
    return fail(400);
  const id = env.VAULT.idFromName(token);
  const result = await env.VAULT.get(id).update(action, rev, payload);
  if (result.error) return fail(result.error);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
