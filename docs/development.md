# Development

[Back to the project](../README.md)

The frontend uses JavaScript, CSS, esbuild and ExcelJS. Supabase provides authentication, PostgreSQL storage and owner-specific row-level security. Vercel serves the web app and runs the scheduled Web Push endpoint.

## Run locally

Use Node.js 24 or newer, npm and Python 3. Run these commands from the repository root.

```sh
npm ci
npm run build
python3 -m http.server 8021 --bind 127.0.0.1 --directory public
```

Open `http://127.0.0.1:8021` and choose **Try demo** for temporary records. The static server serves the frontend only. Rebuild after editing the JavaScript.

## Tests

With the local server running, use a second terminal. Browser tests expect Chromium at `/usr/bin/chromium`.

```sh
node --test practice.test.cjs topics.test.cjs insights.test.cjs
node test.cjs http://127.0.0.1:8021
```

For mocked backup and push tests, serve the same build on port 8022 and run `node snapshots.test.cjs` in another terminal.

## Hosting and data boundaries

- [Vercel configuration](../vercel.json) builds `public/` and schedules [the reminder handler](../api/remind.js). Keep `CRON_SECRET` and `VAPID_PRIVATE` in production environment variables. Rotation requires the matching database digest and public push key.
- The checked-in client configuration points to the hosted Supabase project. For an independent deployment, configure your own project, auth redirects, allowed connections in the content security policy, push keys and reminder origin.
- The SQL files document changes to an existing database. A fresh deployment also needs the base problems table and owner policies. The original verified import was a one-time operation. [Record changes](../changes.sql) check the previously read row, and [snapshots](../snapshots.sql) use a scheduled database job.
- [Scheduling](../practice.cjs), [topic grouping](../topics.cjs), [reports and mastery](../insights.cjs) and [legacy workbook parsing](../tracker.cjs) are separate modules. The [LeetCode link index](../slugs.json) and [topic catalogue](../catalog.json) are local snapshots.
- Keep private keys, credentials, personal workbooks and account exports out of Git.
