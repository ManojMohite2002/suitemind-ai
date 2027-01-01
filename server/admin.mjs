import { createRemoteJWKSet, jwtVerify } from "jose";
const headers = {
  "Cache-Control": "private, no-store",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Frame-Options": "DENY",
};
let keys, domain;
function resolveKeys(issuer) {
  if (domain !== issuer) {
    keys = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer), {
      timeoutDuration: 5000,
    });
    domain = issuer;
  }
  return keys;
}
export async function authorize(request, env, resolve = resolveKeys) {
  const {
    ACCESS_ISSUER: issuer,
    ACCESS_AUD: audience,
    ADMIN_EMAIL: email,
  } = env;
  if (
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer || "") ||
    !/^\w{64}$/.test(audience || "") ||
    !email?.trim()
  )
    return 503;
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || token.length > 16384) return 401;
  try {
    const { payload: p } = await jwtVerify(token, resolve(issuer), {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub", "email"],
      maxTokenAge: "1h",
    });
    if (
      !p.sub ||
      p.type !== "app" ||
      typeof p.email !== "string" ||
      p.email.toLowerCase() !== email.trim().toLowerCase()
    )
      return 403;
    return { expires: Math.min(p.iat + 3600, p.exp) };
  } catch {
    return 401;
  }
}
export async function handle(req, env, resolve) {
  const url = new URL(req.url);
  const reject = (status) =>
    new Response(
      {
        401: "Cloudflare Access sign-in required.",
        403: "Administrator permission required.",
        503: "Admin sign-in is not configured yet.",
        404: "Not found",
        405: "Method not allowed",
      }[status],
      { status, headers },
    );
  if (req.method !== "GET") return reject(405);
  if (req.headers.has("origin") && req.headers.get("origin") !== url.origin)
    return reject(403);
  const session = await authorize(req, env, resolve);
  if (typeof session === "number") return reject(session);
  if (url.pathname === "/api/admin/session")
    return Response.json(
      { role: "admin", expires: session.expires },
      { headers },
    );
  if (url.pathname !== "/") return reject(404);
  return new Response(
    `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>SuiteMind · Admin</title>
 <style>body{margin:0;display:grid;place-items:center;min-height:100svh;background:#eff4ee;color:#153d33;font:16px/1.6 system-ui}main{padding:clamp(24px,5vw,54px);background:white;border:1px solid #dde7df;border-radius:24px;max-width:400px;margin:18px}small{letter-spacing:.13em}h1{font:38px Georgia}a{display:inline-block;color:white;background:#195849;padding:10px 20px;border-radius:12px;text-decoration:none}</style>
 <main><small>SUITEMIND AI · ADMIN</small><h1>Signed in</h1><p>Administrator access verified. Session valid until ${new Date(session.expires * 1000).toUTCString()}.</p><a href="/cdn-cgi/access/logout">Sign out</a></main></html>`,
    { headers: { ...headers, "Content-Type": "text/html;charset=utf-8" } },
  );
}
export default { fetch: (req, env) => handle(req, env) };
