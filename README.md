# SuiteMind AI

[Open the assistant](https://suitemind-ai.maheshmohite6520.workers.dev/)

Independent NetSuite tutor with six response modes, English, Hindi and Marathi, code highlighting, optional local chat storage (15 conversations), Markdown and print export.

## Development

Run npm ci once, then npm run dev. Open the local URL printed by Vite. The interface runs locally and sends chat requests through Vite to the deployed Cloudflare Worker. Internet access is required for AI replies. Stop with Ctrl+C. For Worker development use Node 22.19+ and run npm run build followed by npx wrangler dev. Workers AI requires a connected Cloudflare account and consumes its allowance. Run npm run deploy to publish.

## How answers work

The Worker selects excerpts from a snapshot of 35 [NetSuite study notes](https://github.com/ManojMohite2002/NetSuite-Learning) and attempts to read up to two matching Oracle pages from a fixed list. Links marked further reading provided no excerpt. Other questions use model knowledge. Verify advice in a sandbox.

The model receives the current prompt and up to three truncated earlier exchanges. Never submit customer data, credentials or production logs. The Worker has no NetSuite account access. Per-IP rate limiting does not guarantee a daily budget.
