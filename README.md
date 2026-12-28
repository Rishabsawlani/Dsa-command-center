# Dsa-command-center
Helps in tracking dsa questions and it's revision

## Development

Run `npm ci && npm run build`, serve public on localhost port 8021 and run `node test.cjs` with Chromium installed. Use Node 24 or newer. Tests use temporary demo data. The browser uses the project publishable key with authenticated row-level security. Never commit account data, workbooks, service keys or environment files.

## Hosting

Vercel builds public and serves api/remind.js. The existing Supabase project has problems and owner policies, plus the changes recorded in migration.sql and claim.sql. These were already applied. Keep CRON_SECRET and VAPID_PRIVATE in production environment variables. Rotating them also requires updating the digest in dsa_due and the matching public push key in config.json. The daily job runs at 03:00 UTC. Devices must grant push permission. Sync runs after writes, on focus and via Sync.

## Data

The one-time import requires a matching verified email. The app preserves raw master rows in legacy. Original N/A identifiers use 1000000 plus tracker index internally. Only explicit title suffixes populate historical grades. Imported due dates remain empty. New graded reviews schedule future practice. JSON restore merges by problem number, replacing matches. Excel contains Problems, Reviews and original tracker values. Keep the original workbook for its formatting and metadata.
