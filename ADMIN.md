# SuiteMind administrator access

The [sign-in page](https://manojmohite2002.github.io/suitemind-ai/admin.html) links to a separate admin Worker. The public application never receives administrator credentials. The admin Worker uses both D1 databases after authorization. It reads the public budget via a service binding. Cloud history keys, feedback receipts and GitHub credentials do not grant administrator access.

## Configure Cloudflare Access

1. Enable Cloudflare Access on the production workers.dev hostname of suitemind-admin only. Leave the public suitemind-ai hostname unchanged. Disable previews.
2. In Zero Trust, open the Access application for the admin hostname. Cover all paths. Allow only the exact owner email with an approved identity provider. Set the application session to one hour. Remove any broader Allow or Bypass rules. Keep the identity provider account protected with MFA.
3. Get the team URL (https://TEAM.cloudflareaccess.com without a trailing slash) and application audience tag from Cloudflare. Set the following secrets in a private terminal at the project root. Enter the value at each prompt. Never use VITE variables.

```powershell
npx wrangler secret put ADMIN_EMAIL --config wrangler.admin.jsonc
npx wrangler secret put ACCESS_ISSUER --config wrangler.admin.jsonc
npx wrangler secret put ACCESS_AUD --config wrangler.admin.jsonc
```

4. Run npm test and npm run deploy:admin. The public Worker deploys separately. Cloudflare must challenge a signed-out browser before reaching either / or /api/admin/session. Sign in as the owner, verify the expiry, sign out via /cdn-cgi/access/logout and check again in a fresh private window. A 503 indicates incomplete configuration. A 401 or 403 is a denial.
5. To suspend access, revoke the user's Cloudflare Access sessions and remove their Allow policy. A missing ADMIN_EMAIL secret also disables Worker authorization.

## Contract

Every admin request requires a Cloudflare Access application assertion. The Worker checks the signature using the configured team's published keys, issuer, audience, time bounds, token type and exact email. GET /api/admin/session exposes only role and expiry after authorization. Sessions older than one hour are rejected even if the application policy is longer. Responses are private and not cacheable. The dashboard shows 1, 7, 30 or 90 UTC days and exports aggregate usage only. The inbox lists retained reports, with shared text visible only on individual reports. Only same-origin form submissions can update status. Stale status changes return HTTP 409. No new access policy is needed for individual paths when the whole admin hostname is protected. Run npm run deploy:admin separately from public site deployments.

[Cloudflare JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) · [Session management](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/)
