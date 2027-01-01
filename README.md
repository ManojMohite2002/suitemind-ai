# SuiteMind AI

[GitHub Pages](https://manojmohite2002.github.io/suitemind-ai/) · [Cloudflare app](https://suitemind-ai.maheshmohite6520.workers.dev/)

Independent NetSuite tutor with six response modes, English, Hindi and Marathi, code highlighting, optional local chat storage (15 conversations), Markdown and print export.

## Development

Run npm ci once, then npm run dev. Open http://127.0.0.1:5174/ for development. The production preview runs at http://127.0.0.1:4174/. Both commands stop if their assigned port is busy. The interface runs locally and sends chat requests through Vite to the deployed Cloudflare Worker. Internet access is required for AI replies. Stop with Ctrl+C. For Worker development use Node 22.19+ and run npm run build followed by npx wrangler dev. Workers AI requires a connected Cloudflare account and consumes its allowance. Run npm run deploy to publish.

## How answers work

The Worker selects excerpts from a snapshot of 35 [NetSuite study notes](https://github.com/ManojMohite2002/NetSuite-Learning) and attempts to read up to two matching Oracle pages from a fixed list. Links marked further reading provided no excerpt. Other questions use model knowledge. Verify advice in a sandbox.

The model receives the current prompt and up to three truncated earlier exchanges. Never submit customer data, credentials or production logs. The Worker has no NetSuite account access. Per-IP rate limiting does not guarantee a daily budget.

## Validation and releases

Use Node 22.19 or newer and run `npm test` for offline checks. On pushes to main, GitHub Actions runs tests and publishes the Vite frontend to Pages. The local Vite proxy and Pages both use the hosted API. Backend releases require a separate `npm run deploy` from an authorized Cloudflare session.

Reviewed summaries in server/guide.mjs provide topic-specific guidance when Oracle pages cannot be read. A reviewed note is maintained manually. Only a link marked retrieved indicates that the Worker obtained page text during the request. Check generated scripts against Oracle documentation and test in a sandbox.
## Repeating the quality audit

Run `node tests/audit.mjs` from the project root for a live, paced 50-question run against the public Worker. This uses Cloudflare AI allowance. It stops on the first service failure and writes synthetic prompts, responses, references and timings to the ignored .audit folder. The ordinary test suite never makes these requests. Review the answers manually for accuracy, completeness, unsupported claims and actionable examples. Run generated code only after review in a sandbox.

## Phase 1.2 checks

Use `node tests/audit.mjs --phase12` for the second set of 50 questions. Both live suites consume the shared Workers AI quota. Offline tests use no quota.

For recognized full-script requests in English, Developer mode waits for the full answer. Acorn parses fenced JavaScript without executing it. Heuristics check selected entry points, dependencies, and API patterns. The Worker can request one correction, using additional inference time and quota. A warning means the second result still needs attention. Even a clean check cannot establish NetSuite compatibility. Verify behavior in a sandbox. Other requests continue to stream.

## Knowledge retrieval

Search the learning library by lesson number, title, abbreviation or words in the bundled notes. Choose **Ask** to draft a Tutorial prompt and edit it before sending. The library loads the 35 public lesson snapshots on demand. New GitHub changes require refreshing the snapshot and redeploying.

The Worker ranks passages using word frequency, document frequency, passage length and title matches. A small English, Hindi and Marathi synonym list expands common terms. Follow-ups can reuse subjects from up to three prior questions. The Worker attempts at most two matching Oracle HTML pages per request from 38 approved URLs. It never follows user-provided URLs. Relevant paragraphs are selected from the first 48,000 extracted characters.

The response distinguishes live Oracle text, manually reviewed guidance, links for further reading, and study notes. The library and sources panel show matching study-note excerpts. These references show what context was available to the model, not proof of every claim. Always verify scripts in a sandbox.

## SuiteScript Playground

[Open the editor](https://manojmohite2002.github.io/suitemind-ai/#/playground) or use **Edit** on a JavaScript answer in chat. Start from a template, paste a script, or open a local .js or .txt file up to 64 KiB. The editor loads on demand. Drafts live in memory while you switch between chat and the playground. Download a .js file before reloading or closing the tab.

Checks run in the browser as you type. Use Validate or Ctrl/Cmd + Enter to check immediately. Click a line-specific issue to jump to its location. The editor does not execute or deploy scripts. Syntax and heuristic checks cannot guarantee that a script will work in your account.

Explain and Debug send the current selection (or the full script if nothing is selected) and optional context to Cloudflare. The 3,000-character request limit includes the analysis instruction. Remove credentials, client data and confidential code before submitting. No AI output is applied automatically.

## Learning and cloud history

Open #/learn to explore 35 lessons across six tracks. Bookmark lessons, mark them complete and try each track's knowledge check. Guest progress stays in this browser.

Cloud history is optional. Store the generated sign-in key in a password manager. Anyone with the key can open the backup and lost keys cannot be recovered. Save or update individual chats (up to 15) and back up progress separately. Sign in with the same key to restore on another device. Signing out leaves local copies on the device.

The browser encrypts backups with AES-GCM before sending them to /api/vault. The Worker stores encrypted snapshots in the SuiteVault Durable Object. AI requests are separate and send prompt content to the model provider. Keep company data and credentials out of prompts.

## Answer quality and release checks

Run npm test locally, then npm run build. After publishing the Worker use npm run smoke for five synthetic live questions (uses provider quota). Add -- --show for manual review. Wait at least a minute between runs. These probes verify transport, reference selection and expected concepts, not factual correctness.

Reviewed notes in server/knowledge.mjs supplement live Oracle text and are linked separately. Recheck the notes against the linked pages when releases change. Some English Detailed, Debug and Tutorial explanations use one bounded revision for missing concepts. This can increase latency. Full script requests can also trigger static checks. Always validate examples in a sandbox.

For 429 wait a minute. For 503 check the AI binding and quota. If responses are incomplete, check the provider finish reason and stream termination. Never log real prompts, keys or chat history when reproducing problems.

## Reference mode and quality checks

The Worker ranks curated Oracle help notes by exact API name, aliases and document frequency, then fetches up to two allowlisted pages and relevant lesson passages. Inspect the linked documentation before relying on a result. Some usage-unit questions and one-expression requests are resolved directly. Code is parsed, never executed against an account.

When model access fails the answer is marked as reference material, or explicitly unavailable. A quota signal pauses repeat model calls for 60 seconds per Worker isolate. Some Hindi and Marathi topics have localized notes. Other fallback material can be in English. Responses expose X-Answer-Mode, X-AI-Status and X-SuiteMind-Revision without provider error details. The live smoke test requires generated answers and will flag fallback mode. Run npm test for offline regression checks.

## Workspace tools

- Chat can send up to three relevant prior turns. Pin context for a follow-up or turn memory off.
- Playground estimates known API governance costs from JavaScript syntax. Check loop counts, record types and dynamic calls separately. AI review and migration suggestions require verification in a sandbox.
- [Documents](https://manojmohite2002.github.io/suitemind-ai/#/documents) searches selectable PDF text or plain files locally. Up to three displayed passages and your question go to Cloudflare only when you ask AI. Citations identify supplied labels and do not guarantee correctness. Avoid sensitive documents. No OCR.
- Architecture creates editable diagrams and exports. Interview offers three levels with local concept checks. Each has an optional AI action.
- Insights shows recent activity for this tab. Metrics exclude prompt and reply text. Chat history has its own controls.
- The [sandbox guide](SANDBOX.md) covers the local read-only metadata connector. Never put credentials in frontend code.

## Manual model evaluation

With Node 22.19+ run `npm run audit:model` from the repository root only when ready to spend live Workers AI allowance. This sends 100 fixed prompts sequentially to production over about 18 minutes. It stops on quota. Inspect the new ignored .audit-* folder for each answer, mode, response time and expected concept. Grade manually, separating unavailable or fallback replies from generated answers. These repeated prompts measure regression on known examples. They do not estimate accuracy on new questions.

## Shared AI budget

The Worker uses a single SQLite-backed SuiteBudget Durable Object. GET /api/status shows the UTC reset timestamp (milliseconds), estimated remaining units, daily limit, model attempts and pause reason. No prompts, user IDs or documents are sent to this counter. It begins empty on first deployment. It cannot see other applications or earlier provider usage.

DAILY_BUDGET in wrangler.jsonc defaults to 8000 estimated Neurons. Set it to 0 and redeploy to disable generation. Each model attempt reserves estimated input (UTF-8 bytes divided by three plus 128 tokens) and maximum output at the [model rates](https://developers.cloudflare.com/workers-ai/platform/pricing/). Provider usage replaces the estimate when supplied. Streams and failed calls keep their reservation. Recheck rates when switching models. Compare against the Cloudflare dashboard before raising the limit. This is not a billing guarantee.

The app switches to reference responses for exhausted budgets or unavailable accounting. Document AI pauses while local reading remains available. A provider quota error pauses generation until midnight UTC. Three consecutive invocation failures trigger a one-minute pause. Late stream interruptions still need a manual retry. The six-per-minute IP limit remains active. The browser asks for references after ten generated replies per tab per UTC day. Clearing storage or switching tabs can reset this courtesy limit.

After deployment check /api/status, test a short question, and confirm the counter changes. Run npm run smoke only when provider capacity is available. The 100-prompt audit also uses the shared allowance and can return references when it runs out.

## Beta privacy controls

Open [Privacy & terms](https://manojmohite2002.github.io/suitemind-ai/#/privacy) or use the sidebar. Approval is held in memory separately for chat, code, documents, architecture and interview. Cancel prevents that submission. Revoking applies to future requests. Reload to discard approvals. Browser controls are not API authentication. Only use synthetic, non-confidential examples. Pattern detection can miss sensitive data and can reject legitimate examples.

Device reset removes local chats, progress, theme and this tab's activity on the current origin. Repeat on other sites or browsers. Close other tabs first. Keep your sign-in key and separately delete optional backups in Cloud history before discarding it. Downloaded copies are outside the app.

The Worker checks origins and applies an outer 90 requests per minute per IP guard in addition to chat and vault limits. Shared networks can hit limits. Keep noindex during the pilot. Before wider promotion verify the contact route, review the notices for your intended users and check live AI capacity. Feedback is separate and voluntary.

## Opt-in beta analytics

In Privacy & terms, select **Share anonymous analytics** to participate for this tab. Stop sharing there at any time. Clearing device data also stops sharing. Consent is independent of AI permission. No prior activity is replayed. No reporting endpoint is publicly exposed.

With Cloudflare D1 access, run `npm run report:daily`, `npm run report:weekly` or `npm run report:monthly` from the project folder. These are read-only queries on the deployed database. Daily rows use UTC. Weeks begin Monday. Periods can be incomplete at either end of the retention window.

- session counts opt-ins once per tab storage context, not unique people. For a LinkedIn campaign use the link https://manojmohite2002.github.io/suitemind-ai/?utm_source=linkedin before any hash. Allowed tags are linkedin, portfolio and github. Without a tag, browser referrer restrictions may classify a visit as Direct.
- requests counts completed attempts by tool including errors. outcome counts model replies, reviewed facts, reference fallbacks, unanswered attempts and errors, with average client time rounded from whole seconds capped at 90. These are separate breakdowns of the same attempts. Do not add them together. Check /api/status for shared AI budget usage.
- topic uses a browser keyword estimate for chat only. use counts selected local actions (document load, diagram generation, practice review, sandbox import and learning navigation).
- Reports reflect voluntary browser submissions. Failures, blockers and automated submissions can skew results. Do not use them for billing or verified accuracy.

The database holds daily category totals only. A scheduled Worker at 00:12 UTC removes days older than the current and preceding 89 UTC dates. The cleanup query is in server/collector.mjs. Revoke consent to stop future submissions. No identifier exists to delete a single person's past contributions. Infrastructure backup retention is separate.

For a separate environment bind your own D1 database as ANALYTICS and apply analytics/schema.sql. The local Vite proxy uses the production Worker, so keep sharing off during development. Run npm test for isolated SQLite tests.

## Feedback inbox

Use Feedback & requests in the sidebar for a bug or feature request. Answer ratings require a separate Send feedback action. Submissions go to the production Worker even from the local Vite proxy. No analytics permission is required. Only chat offers an opt-in attachment of editable text excerpts. Do not include production information. Screening may miss sensitive data.

Save the private receipt when submitting. Open Feedback & requests → Check a receipt to view the status or permanently remove the active record. The receipt is a bearer secret. It cannot retrieve the original comment. The app stores only its digest. A lost receipt cannot be recovered. Reports are scheduled for deletion after 90 days and may briefly remain in provider recovery copies.

From a private terminal with authorized Cloudflare D1 access:

- `npm run feedback -- list` shows metadata for up to 100 recent reports.
- `npm run feedback -- view 12` shows the selected comment and any attached text. Replace 12 with a real ID. Treat submissions as untrusted text.
- `npm run feedback -- set 12 reviewing` sets status. Available values are open, reviewing, resolved and closed.

No public listing or administrative HTTP endpoint is provided. The API accepts eight requests per minute per IP for feedback, including status and deletion. Duplicate retries with the same receipt are rejected. Fresh submissions can still be repeated. Ratings are voluntary signals, not verified unique votes.

For separate deployments provision a dedicated D1 database, apply analytics/feedback.sql and bind it as FEEDBACK. The daily scheduled Worker also performs cleanup.

[Administrator access and verification](ADMIN.md)

## Landing page and campaign links

The root page is a static introduction. The workspace lives at workspace.html. Older /#/ links redirect to the workspace with their original route. For LinkedIn use https://manojmohite2002.github.io/suitemind-ai/?utm_source=linkedin and keep the campaign tag before any hash. The landing page does not record visits. A supported campaign source is forwarded to the workspace where sharing anonymous analytics remains optional.

Both deployments point to the GitHub Pages landing URL as canonical. The social card is committed at public/suitemind-social.png. After artwork or copy changes, run npm run social:render with Chrome installed and commit the updated PNG. To refresh a cached image, use a new filename consistently in metadata and tests. Check a share draft or the LinkedIn Post Inspector before announcing the launch. The share button opens LinkedIn without automatically publishing a post.

During beta the landing page requests no indexing. Before public launch review the page, change only the landing page robots directive to index,follow, update the beta test in tests/seo.test.mjs and copy seo/sitemap.xml to public/sitemap.xml. Verify the deployed XML before submitting it. Keep the workspace, admin sign-in and private dashboard out of search. The prepared sitemap contains only the canonical landing page. The GitHub Pages project is hosted under a path and does not own the origin's robots.txt.
